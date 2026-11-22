import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Miniflare } from 'miniflare';
it('creates relational tables and cascades device deletion', async () => {
  const mf = new Miniflare({
    modules: true,
    script: 'export default {fetch(){return new Response("ok")}}',
    d1Databases: ['DB'],
    compatibilityDate: '2026-07-01',
  });
  try {
    const db = await mf.getD1Database('DB');
    const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
    for (const sql of schema.split(';').filter((s) => s.trim())) await db.prepare(sql).run();
    await db
      .prepare(
        "INSERT INTO parents (id,google_id,email,name) VALUES ('p','g','p@example.com','Parent')",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO devices (id,parent_id,name,device_token) VALUES ('d','p','Laptop','token')",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO site_limits (id,device_id,domain,daily_minutes) VALUES ('l','d','youtube.com',30)",
      )
      .run();
    await db.prepare("DELETE FROM devices WHERE id='d'").run();
    expect((await db.prepare('SELECT * FROM site_limits').all()).results).toHaveLength(0);
  } finally {
    await mf.dispose();
  }
});
