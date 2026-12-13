// Purpose: Database seed. Creates the 3 roles and one development Administrator account
// from environment variables (SEED_ADMIN_*). Idempotent: safe to run twice.
// Connects to: data-source.ts, AuthService (same bcrypt hashing), README setup steps.
// Refuses to run in production so a real deployment can never silently create a default admin.
import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import dataSource from './data-source';
import { Role } from '../roles/entities/role.entity';
import { User } from '../users/entities/user.entity';

const ROLES: Array<{ name: string; description: string }> = [
  { name: 'Administrator', description: 'Full access including user management and audit logs.' },
  { name: 'Security Analyst', description: 'Can upload CSVs, run analysis and manage incidents.' },
  { name: 'Viewer', description: 'Read-only access to dashboards, events, predictions and reports.' },
];

async function seed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed in NODE_ENV=production.');
  }
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';
  const adminFullName = (process.env.SEED_ADMIN_FULL_NAME || 'System Administrator').trim();
  if (!adminEmail || adminPassword.length < 8) {
    throw new Error(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars, letters + digits) must be set in backend/.env before seeding.',
    );
  }

  await dataSource.initialize();
  try {
    const roleRepo = dataSource.getRepository(Role);
    const userRepo = dataSource.getRepository(User);

    const rolesByName = new Map<string, Role>();
    for (const def of ROLES) {
      let role = await roleRepo.findOne({ where: { name: def.name } });
      if (!role) {
        role = await roleRepo.save(roleRepo.create({ name: def.name, description: def.description }));
      }
      rolesByName.set(def.name, role);
    }

    const adminRole = rolesByName.get('Administrator') as Role;
    const existing = await userRepo.findOne({ where: { email: adminEmail } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await userRepo.save(
        userRepo.create({
          email: adminEmail,
          fullName: adminFullName,
          passwordHash,
          roleId: adminRole.id,
          isActive: true,
        }),
      );
      console.log(`Seeded administrator account: ${adminEmail}`);
    } else {
      console.log(`Administrator account already exists: ${adminEmail} (left unchanged)`);
    }
    console.log('Seed complete.');
  } finally {
    await dataSource.destroy();
  }
}

seed().catch((error) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
