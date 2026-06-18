import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { getPool } from "@meridian/db";
import { getTenant } from "../tenant.js";

const UsageEventInput = z.object({
  customer_id: z.string().uuid(),
  metric: z.string().min(1).max(64),
  quantity: z.number().nonnegative(),
  occurred_at: z.string().datetime().optional(),
});

const BatchInput = z.object({
  events: z.array(UsageEventInput).min(1).max(500),
});

const RollupsQuery = z.object({
  customer_id: z.string().uuid().optional(),
  metric: z.string().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

export const usageRoutes: FastifyPluginAsync = async (server) => {
  // Daily usage aggregates produced by the usage-aggregator service.
  server.get("/rollups", async (req) => {
    const tenant = getTenant(req);
    const q = RollupsQuery.parse(req.query);
    const pool = getPool();

    const conditions: string[] = ["tenant_id = $1"];
    const params: unknown[] = [tenant.tenantId];
    if (q.customer_id) {
      params.push(q.customer_id);
      conditions.push(`customer_id = $${params.length}`);
    }
    if (q.metric) {
      params.push(q.metric);
      conditions.push(`metric = $${params.length}`);
    }
    params.push(q.limit);

    const result = await pool.query(
      `SELECT customer_id, metric, day, total_quantity, updated_at
       FROM daily_usage_rollups
       WHERE ${conditions.join(" AND ")}
       ORDER BY day DESC, metric ASC
       LIMIT $${params.length}`,
      params
    );
    return { data: result.rows };
  });

  server.post("/", async (req, reply) => {
    const tenant = getTenant(req);
    const body = parseBody(req.body);
    const pool = getPool();

    const accepted: string[] = [];
    for (const e of body.events) {
      const result = await pool.query<{ id: string }>(
        `INSERT INTO usage_events
           (tenant_id, customer_id, metric, quantity, occurred_at)
         VALUES ($1, $2, $3, $4, COALESCE($5::timestamptz, NOW()))
         RETURNING id`,
        [tenant.tenantId, e.customer_id, e.metric, e.quantity, e.occurred_at ?? null]
      );
      const row = result.rows[0];
      if (row) accepted.push(row.id);
    }

    return reply.code(202).send({ accepted });
  });
};

function parseBody(body: unknown): { events: z.infer<typeof UsageEventInput>[] } {
  if (body && typeof body === "object" && "events" in body) {
    return BatchInput.parse(body);
  }
  return { events: [UsageEventInput.parse(body)] };
}
