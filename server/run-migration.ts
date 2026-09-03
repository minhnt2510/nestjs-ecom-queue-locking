import pg from 'pg';
const { Client } = pg;
async function main() {
  const client = new Client({ connectionString: 'postgresql://nguyentanminh:123456@localhost:5432/nestjs_ecom_KhoaLuanTotNghiep' });
  await client.connect();
  try {
    await client.query('ALTER TABLE "Order" ADD COLUMN "sellerNote" TEXT');
    console.log('Added sellerNote column');
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}
main();
