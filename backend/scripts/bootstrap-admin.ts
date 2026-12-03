import { PrismaClient, AdminRole } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function bootstrap() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Bootstrap email and password are required.');
  }

  if (password.length < 12 || password.length > 128) {
    throw new Error('Password must contain between 12 and 128 characters.');
  }

  const existingSuperAdmin = await prisma.adminUser.findFirst({
    where: { role: AdminRole.SUPER_ADMIN },
    select: { id: true },
  });

  if (existingSuperAdmin) {
    throw new Error('A Super Admin already exists. Bootstrap refused.');
  }

  const existingEmail = await prisma.adminUser.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingEmail) {
    throw new Error('This email already belongs to an administrator.');
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
  });

  const admin = await prisma.adminUser.create({
    data: {
      email,
      passwordHash,
      displayName: 'NEXUS Super Admin',
      role: AdminRole.SUPER_ADMIN,
      isEnabled: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
    },
  });

  console.log('Super Admin created successfully.');
  console.log(`Admin ID: ${admin.id}`);
  console.log(`Email: ${admin.email}`);
  console.log(`Role: ${admin.role}`);
}

bootstrap()
  .catch((error) => {
    console.error('Bootstrap failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
