// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PetMedicalRecord {
    address public owner;

    enum Status { Pending, Approved, Rejected, Paid }

    struct MedicalRecord {
        address vetAddress;
        string recordHash;
        uint timestamp;
        uint price;
        Status status;
    }

    mapping(uint => MedicalRecord[]) public animalRecords;
    
    uint[] public allAnimalIds; 
    mapping(uint => bool) public idExists;

    event StatusChanged(uint indexed animalId, uint index, Status newStatus);

    constructor() { owner = msg.sender; }

    function addRecord(uint _animalId, string memory _recordHash, uint _price) public {
        MedicalRecord memory newRecord = MedicalRecord({
            vetAddress: msg.sender,
            recordHash: _recordHash,
            timestamp: block.timestamp,
            price: _price,
            status: Status.Pending
        });
        animalRecords[_animalId].push(newRecord);

        // CATET ID BIAR ADMIN BISA LIAT
        if (!idExists[_animalId]) {
            allAnimalIds.push(_animalId);
            idExists[_animalId] = true;
        }
    }

    function approveRecord(uint _animalId, uint _index) public {
        animalRecords[_animalId][_index].status = Status.Approved;
        emit StatusChanged(_animalId, _index, Status.Approved);
    }

    function rejectRecord(uint _animalId, uint _index) public {
        animalRecords[_animalId][_index].status = Status.Rejected;
        emit StatusChanged(_animalId, _index, Status.Rejected);
    }

    function payBill(uint _animalId, uint _index) public payable {
        MedicalRecord storage record = animalRecords[_animalId][_index];
        require(record.status == Status.Approved, "Belum Approved!");
        require(msg.value >= record.price, "Uang Kurang!");
        record.status = Status.Paid;
        payable(owner).transfer(msg.value);
        emit StatusChanged(_animalId, _index, Status.Paid);
    }

    function getRecords(uint _animalId) public view returns (MedicalRecord[] memory) {
        return animalRecords[_animalId];
    }

    function getAllIds() public view returns (uint[] memory) {
        return allAnimalIds;
    }
}