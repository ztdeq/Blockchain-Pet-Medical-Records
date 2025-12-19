const hre = require("hardhat");

async function main() {
  // 1. Ambil "pabrik" pembuat kontraknya (sesuaikan nama dalam tanda kutip dengan nama kontrak lu!)
  const ContractFactory = await hre.ethers.getContractFactory("PetMedicalRecord");

  // 2. Mulai proses deploy (upload)
  console.log("Sedang men-deploy kontrak...");
  const contract = await ContractFactory.deploy();

  // 3. Tunggu sampe selesai masuk ke blockchain
  await contract.waitForDeployment();

  // 4. Kasih tau alamatnya dimana
  console.log("Berhasil! Kontrak dideploy ke alamat:", contract.target);
}

// Ini boilerplate biar bisa jalan async
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});