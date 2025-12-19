// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title AnimalMedicalRecord
 * @dev Smart Contract untuk mencatat dan memverifikasi rekam medis hewan.
 * Hanya menyimpan metadata dan hash konten rekam medis (yang disimpan off-chain).
 */
contract AnimalMedicalRecord {
    // Alamat pemilik kontrak (klinik/vet utama)
    address public owner;

    // Struktur data untuk menyimpan entri rekam medis
    struct MedicalRecord {
        address vetAddress; // Alamat dokter hewan yang mencatat
        string recordHash;    // Hash (SHA256) dari dokumen rekam medis lengkap (data off-chain)
        uint timestamp;       // Waktu pencatatan rekam medis
    }

    // Mapping untuk menyimpan semua rekam medis.
    // Memetakan ID Hewan (uint) ke array (daftar) MedicalRecord.
    mapping(uint => MedicalRecord[]) public animalRecords;

    // Event yang dikeluarkan saat rekam medis baru berhasil ditambahkan.
    event RecordAdded(
        uint indexed animalId,
        address indexed vetAddress,
        string recordHash,
        uint timestamp
    );

    // Modifier untuk membatasi akses fungsi hanya kepada pemilik kontrak (klinik utama).
    modifier onlyOwner() {
        require(msg.sender == owner, "Hanya pemilik (owner) yang dapat memanggil fungsi ini.");
        _;
    }

    /**
     * @dev Constructor, dieksekusi hanya sekali saat kontrak di-deploy.
     * Mengatur alamat yang mendeploy sebagai pemilik (owner).
     */
    constructor() {
        owner = msg.sender;
    }

    /**
     * @dev Fungsi untuk menambahkan entri rekam medis baru ke blockchain.
     * @param _animalId ID unik untuk mengidentifikasi hewan.
     * @param _recordHash Hash SHA256 dari rekam medis yang disimpan off-chain.
     */
    function addRecord(uint _animalId, string memory _recordHash) public onlyOwner {
        // Memastikan ID Hash tidak kosong
        require(bytes(_recordHash).length > 0, "Hash rekam medis tidak boleh kosong.");

        // Membuat struct MedicalRecord baru
        MedicalRecord memory newRecord = MedicalRecord({
            vetAddress: msg.sender,
            recordHash: _recordHash,
            timestamp: block.timestamp
        });

        // Menambahkan rekam medis ke array yang terkait dengan ID hewan
        animalRecords[_animalId].push(newRecord);

        // Memicu Event
        emit RecordAdded(_animalId, msg.sender, _recordHash, block.timestamp);
    }

    /**
     * @dev Fungsi view untuk mengambil semua rekam medis (metadata dan hash) berdasarkan ID Hewan.
     * @param _animalId ID unik hewan.
     * @return Array dari MedicalRecord.
     */
    function getRecords(uint _animalId) public view returns (MedicalRecord[] memory) {
        // Mengembalikan array penuh dari rekam medis untuk ID hewan tersebut.
        return animalRecords[_animalId];
    }
}