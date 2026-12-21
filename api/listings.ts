import { connect } from '@tidbcloud/serverless';

const conn = connect({ url: process.env.DATABASE_URL });

export default async function handler(req: any, res: any) {
  try {
    const rows = await conn.execute(`
      SELECT 
        l.id, l.headline, l.bio, l.location, l.years_experience, l.status,
        c.name AS category
      FROM listings l
      LEFT JOIN categories c ON l.category_id = c.id
      WHERE l.status = 'approved'
      ORDER BY l.created_at DESC
    `);

    return res.status(200).json(rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}