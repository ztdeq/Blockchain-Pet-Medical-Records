const hre = require("hardhat");

async function main() {
  // --- KONFIGURASI ---
  // 1. Masukin Alamat Kontrak yang tadi lu dapet pas deploy (Cek terminal sebelumnya)
  const CONTRACT_ADDRESS = "0xbab108153ed0609747d6aa3527f8256c35398dfa74dcaa4f64baadb13b6eb04f"; 
  
  // 2. Data Simulasi
  const petId = 101; // Ceritanya ID Kucing: 101
  const recordHash = "QmHashDataRontgenKucingSakitPerut"; // Ceritanya ini link IPFS/Hash file medis

  // --- MULAI INTERAKSI ---
  console.log("🔄 Menghubungkan ke kontrak di:", CONTRACT_ADDRESS);
  
  // Ambil cetakan kontrak (Harus sama nama kontraknya kayak di .sol)
  const ContractFactory = await hre.ethers.getContractFactory("PetMedicalRecord");
  const contract = await ContractFactory.attach(CONTRACT_ADDRESS);

  // --- SKENARIO 1: INPUT DATA (DOKTER) ---
  console.log(`\n📝 Sedang menambahkan data medis untuk Hewan ID: ${petId}...`);
  const tx = await contract.addRecord(petId, recordHash);
  
  console.log("⏳ Menunggu konfirmasi blockchain...");
  await tx.wait(); // Tunggu transaksi selesai
  console.log("✅ Data berhasil disimpan! Hash Transaksi:", tx.hash);

  // --- SKENARIO 2: BACA DATA (PEMILIK/KLINIK) ---
  console.log(`\n🔍 Membaca rekam medis Hewan ID: ${petId}...`);
  const records = await contract.getRecords(petId);

  console.log("📂 Data ditemukan:", records.length, "rekam medis.");
  
  // Loop data biar enak dibaca
  records.forEach((rec, index) => {
    console.log(`   [Rekam Medis #${index + 1}]`);
    console.log(`   - Dokter: ${rec.vetAddress}`);
    console.log(`   - Hash Data: ${rec.recordHash}`);
    console.log(`   - Waktu: ${new Date(Number(rec.timestamp) * 1000).toLocaleString()}`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});