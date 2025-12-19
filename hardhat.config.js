require("@nomicfoundation/hardhat-toolbox");

/** @type {import('hardhat/config').HardhatUserConfig} */
module.exports = {
  solidity: "0.8.24",
  networks: {
  localhost: {
    url: "http://127.0.0.1:8545" // <-- Ini Hardhat Node (Terminal)
  },
  ganache: {
    url: "http://127.0.0.1:7545", // <-- Ini Ganache App (Cek port di aplikasi Ganache lu!)
    chainId: 1337,
    accounts: ["0xbab108153ed0609747d6aa3527f8256c35398dfa74dcaa4f64baadb13b6eb04f"]
  }
}
};