import { SerialPort } from "serialport";

async function main() {
  const ports = await SerialPort.list();
  for (const p of ports) {
    // Common fields: path, manufacturer, serialNumber, vendorId, productId
    console.log(
      JSON.stringify(
        {
          path: p.path,
          manufacturer: p.manufacturer,
          serialNumber: p.serialNumber,
          vendorId: p.vendorId,
          productId: p.productId
        },
        null,
        2
      )
    );
  }
  if (!ports.length) {
    console.log("No serial ports found.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

