const { pool } = require("../../lib/db");
const { HttpError } = require("../../lib/errors");

async function readDefaultFreeCredits(client) {
  const db = client ?? pool;
  const { rows } = await db.query(
    `SELECT value FROM system_settings WHERE key = 'default_free_credits' LIMIT 1`,
  );
  const parsed = Number.parseInt(rows[0]?.value ?? "100", 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 100;
}

/**
 * Ensures FREE subscription and credit balance exist (idempotent).
 * @param {string} userId
 * @param {import("pg").PoolClient} [client]
 */
async function ensureUserBilling(userId, client) {
  const db = client ?? pool;

  const { rows: existingSub } = await db.query(
    `SELECT id FROM subscriptions WHERE user_id = $1 AND status = 'ACTIVE' LIMIT 1`,
    [userId],
  );
  if (existingSub[0]) {
    const { rows: balanceRows } = await db.query(
      `SELECT id FROM credit_balances WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    if (!balanceRows[0]) {
      const freeCredits = await readDefaultFreeCredits(db);
      await db.query(
        `INSERT INTO credit_balances (user_id, balance, monthly_allocation, lifetime_credits_earned)
         VALUES ($1, $2, $3, $4)`,
        [userId, freeCredits, freeCredits, freeCredits],
      );
    }
    return;
  }

  const { rows: planRows } = await db.query(
    `SELECT id, monthly_credits FROM plans WHERE code = 'FREE' AND is_active = TRUE LIMIT 1`,
  );
  const plan = planRows[0];
  if (!plan) {
    throw new HttpError(503, "Free plan is not configured in the database.");
  }

  const freeCredits = await readDefaultFreeCredits(db);
  const monthlyCredits = plan.monthly_credits > 0 ? plan.monthly_credits : freeCredits;

  await db.query(
    `INSERT INTO subscriptions (user_id, plan_id, status, current_period_start, current_period_end)
     VALUES ($1, $2, 'ACTIVE', NOW(), NOW() + INTERVAL '1 month')`,
    [userId, plan.id],
  );

  const { rows: balanceInsert } = await db.query(
    `INSERT INTO credit_balances (user_id, balance, monthly_allocation, lifetime_credits_earned, last_reset_at, next_reset_at)
     VALUES ($1, $2, $3, $4, NOW(), NOW() + INTERVAL '1 month')
     ON CONFLICT (user_id) DO NOTHING
     RETURNING balance`,
    [userId, monthlyCredits, monthlyCredits, monthlyCredits],
  );

  if (balanceInsert[0]) {
    await db.query(
      `INSERT INTO credit_transactions (
         user_id, amount, type, balance_before, balance_after, description
       ) VALUES ($1, $2, 'SUBSCRIPTION_GRANT', 0, $2, $3)`,
      [userId, monthlyCredits, "Welcome credits for Free plan"],
    );
  }
}

/**
 * @param {string} userId
 */
async function getBillingSummary(userId) {
  await ensureUserBilling(userId);

  const { rows } = await pool.query(
    `SELECT
       p.code AS plan_code,
       p.name AS plan_name,
       p.description AS plan_description,
       p.price_cents,
       p.currency,
       p.billing_interval,
       p.monthly_credits AS plan_monthly_credits,
       p.max_chat_requests,
       p.max_image_generations,
       p.max_video_generations,
       p.max_code_requests,
       p.priority_support,
       s.status AS subscription_status,
       s.started_at,
       s.current_period_start,
       s.current_period_end,
       s.canceled_at,
       s.external_customer_id,
       s.external_subscription_id,
       cb.balance,
       cb.monthly_allocation,
       cb.lifetime_credits_earned,
       cb.lifetime_credits_used,
       cb.next_reset_at
     FROM subscriptions s
     JOIN plans p ON p.id = s.plan_id
     LEFT JOIN credit_balances cb ON cb.user_id = s.user_id
     WHERE s.user_id = $1
       AND s.status IN ('ACTIVE', 'TRIALING', 'PAST_DUE')
     ORDER BY s.created_at DESC
     LIMIT 1`,
    [userId],
  );

  const row = rows[0];
  if (!row) {
    throw new HttpError(404, "No active subscription found.");
  }

  const priceCents = row.price_cents ?? 0;
  const currency = row.currency ?? "USD";

  return {
    plan: {
      code: row.plan_code,
      name: row.plan_name,
      description: row.plan_description,
      priceCents,
      currency,
      billingInterval: row.billing_interval,
      monthlyCredits: row.plan_monthly_credits,
      limits: {
        maxChatRequests: row.max_chat_requests,
        maxImageGenerations: row.max_image_generations,
        maxVideoGenerations: row.max_video_generations,
        maxCodeRequests: row.max_code_requests,
      },
      prioritySupport: row.priority_support,
    },
    subscription: {
      status: row.subscription_status,
      startedAt: row.started_at,
      currentPeriodStart: row.current_period_start,
      currentPeriodEnd: row.current_period_end,
      canceledAt: row.canceled_at,
      hasBillingPortal: Boolean(row.external_customer_id),
    },
    credits: {
      balance: row.balance ?? 0,
      monthlyAllocation: row.monthly_allocation ?? 0,
      lifetimeEarned: row.lifetime_credits_earned ?? 0,
      lifetimeUsed: row.lifetime_credits_used ?? 0,
      nextResetAt: row.next_reset_at,
    },
    displayPrice:
      priceCents === 0
        ? "Free"
        : new Intl.NumberFormat("en-US", {
            style: "currency",
            currency,
          }).format(priceCents / 100),
  };
}

/**
 * @param {string} userId
 * @param {import("pg").PoolClient} [client]
 */
async function bootstrapNewUser(userId, client) {
  await ensureUserBilling(userId, client);
}

module.exports = {
  bootstrapNewUser,
  ensureUserBilling,
  getBillingSummary,
};
