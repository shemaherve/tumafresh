import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { seedCatalogIfEmpty } from './catalogData.js'

const prisma = new PrismaClient()

async function main() {
  const adminPasswordHash = await bcrypt.hash('Rwanda@123', 10)
  const demoPasswordHash = await bcrypt.hash('Fresh123', 10)

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      name: 'Herve Dusabe Shema',
      firstName: 'Herve',
      lastName: 'Dusabe Shema',
      email: 'dusabeshemaherve@gmail.com',
      phone: '0788000001',
      role: 'ADMIN',
      adminRoleId: 'manager',
      passwordHash: adminPasswordHash,
    },
    create: {
      name: 'Herve Dusabe Shema',
      firstName: 'Herve',
      lastName: 'Dusabe Shema',
      username: 'admin',
      email: 'dusabeshemaherve@gmail.com',
      phone: '0788000001',
      country: 'Rwanda',
      role: 'ADMIN',
      adminRoleId: 'manager',
      passwordHash: adminPasswordHash,
    },
  })

  await prisma.user.upsert({
    where: { username: 'store' },
    update: {
      name: 'Theo Habimana',
      firstName: 'Theo',
      lastName: 'Habimana',
      email: 'store@tumafresh.test',
      phone: '0788000002',
      role: 'CLERK',
      adminRoleId: 'clerk',
      passwordHash: demoPasswordHash,
    },
    create: {
      name: 'Theo Habimana',
      firstName: 'Theo',
      lastName: 'Habimana',
      username: 'store',
      email: 'store@tumafresh.test',
      phone: '0788000002',
      country: 'Rwanda',
      role: 'CLERK',
      adminRoleId: 'clerk',
      passwordHash: demoPasswordHash,
    },
  })

  await prisma.user.upsert({
    where: { username: 'customer' },
    update: {
      name: 'Alice Uwase',
      firstName: 'Alice',
      lastName: 'Uwase',
      email: 'customer@tumafresh.test',
      phone: '0788000010',
      role: 'CUSTOMER',
      passwordHash: demoPasswordHash,
    },
    create: {
      name: 'Alice Uwase',
      firstName: 'Alice',
      lastName: 'Uwase',
      username: 'customer',
      email: 'customer@tumafresh.test',
      phone: '0788000010',
      country: 'Rwanda',
      role: 'CUSTOMER',
      passwordHash: demoPasswordHash,
      addresses: {
        create: {
          province: 'Kigali City',
          district: 'Gasabo',
          sector: 'Remera',
          address: 'KG 17 Ave, 42',
        },
      },
    },
  })

  await seedCatalogIfEmpty(prisma)
  console.log('Seeded admin, clerk, customer accounts and catalog.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
