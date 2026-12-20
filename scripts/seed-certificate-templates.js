#!/usr/bin/env node
/**
 * Seed the built-in public certificate designs (design repository) into the
 * CertificateTemplate table. Insert-only and idempotent by name: existing
 * templates (including user-created ones) are never modified or deleted.
 * Runs standalone (`node scripts/seed-certificate-templates.js`) and on every
 * Vercel build via scripts/fix-profile-columns.js.
 */
require('dotenv').config({ path: '.env.local' });
require('dotenv').config();

const TEMPLATES = require('./certificate-templates-data');

async function seedCertificateTemplates(prisma) {
  let inserted = 0;
  let skipped = 0;
  for (const t of TEMPLATES) {
    const existing = await prisma.certificateTemplate.findFirst({
      where: { name: t.name },
      select: { id: true, isPublished: true },
    });
    if (existing) {
      skipped++;
      continue;
    }
    await prisma.certificateTemplate.create({
      data: {
        name: t.name,
        scope: t.scope || 'global',
        ownerId: null,
        html: t.html,
        css: t.css,
        isDefault: false,
        isPublished: true,
        publishedAt: new Date(),
      },
    });
    inserted++;
    console.log(`✅ Seeded certificate design: ${t.name}`);
  }
  console.log(`Certificate designs: ${inserted} inserted, ${skipped} already present`);
  return { inserted, skipped };
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log('⚠ No DATABASE_URL — skipping certificate design seeding.');
    return;
  }
  const { PrismaLibSql } = require('@prisma/adapter-libsql');
  const { PrismaClient } = require('@prisma/client');
  const adapter = new PrismaLibSql({
    url: process.env.DATABASE_URL,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });
  const prisma = new PrismaClient({ adapter });
  try {
    await seedCertificateTemplates(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch(e => { console.error('Error:', e.message); process.exit(1); });
}

module.exports = { seedCertificateTemplates, TEMPLATES };
