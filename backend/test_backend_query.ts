import prisma from './src/db';

async function test() {
  console.log("1. Testing connection and counting tables...");
  try {
    const masterCount = await prisma.sensorMaster.count();
    const dataCount = await prisma.sensorData.count();
    const healthCount = await prisma.sensorHealth.count();
    console.log(`Connection successful!`);
    console.log(`- sensor_master count: ${masterCount}`);
    console.log(`- sensor_data count: ${dataCount}`);
    console.log(`- sensor_health count: ${healthCount}`);
  } catch (err) {
    console.error("Connection failed:", err);
    return;
  }

  console.log("\n2. Testing sensor_data raw query...");
  try {
    const latestData = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id,
        timestamp
      FROM sensor_data
      ORDER BY station_id, timestamp DESC;
    `;
    console.log("Raw query latest data output:", latestData);
  } catch (err) {
    console.error("Raw query on sensor_data failed:", err);
  }

  console.log("\n3. Testing sensor_health raw query...");
  try {
    const latestHealth = await prisma.$queryRaw<any[]>`
      SELECT DISTINCT ON (station_id)
        station_id,
        sensor_health,
        battery
      FROM sensor_health
      ORDER BY station_id, timestamp DESC;
    `;
    console.log("Raw query latest health output:", latestHealth);
  } catch (err) {
    console.error("Raw query on sensor_health failed:", err);
  }

  console.log("\n4. Testing SensorData.findFirst order...");
  try {
    const lastUpdateRecord = await prisma.sensorData.findFirst({
      orderBy: { timestamp: 'desc' },
      select: { timestamp: true }
    });
    console.log("Last update record:", lastUpdateRecord);
  } catch (err) {
    console.error("findFirst failed:", err);
  }
}

test().then(() => process.exit(0));
