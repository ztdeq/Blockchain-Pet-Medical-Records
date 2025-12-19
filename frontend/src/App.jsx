import { useState, useEffect } from "react";
import { ethers } from "ethers";
import * as XLSX from "xlsx"; 
import PetMedicalRecordABI from "./PetMedicalRecord.json";

const CONTRACT_ADDRESS = "0x36CCAC836D16055FF0cA3BC975acb080ac060853"; 

//  LIST DOKTER & ADMIN
const AUTHORIZED_DOCTORS = {
  "0x3a09a75d839f026a9778b80f7146c9bf41cc9f72": "Dr. Charlie Putra Chang",
  "0x0757506cabef7a996707f5ff898686c336665793": "Dr. Mufid Akhtar",
  "0xe400f8300666f53b1c5745b38047bf382b896fa0": "Dr. Agnesya Jesikavna"
};
const AUTHORIZED_ADMINS = {
    "0x6b043cbff0d33be700fe1a172cd88523e413ac7e": "Admin Klinik"
};

function App() {
  const [account, setAccount] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [page, setPage] = useState("login");
  const [userName, setUserName] = useState(""); 

  const [localDatabase, setLocalDatabase] = useState([]); 
  const [activityLog, setActivityLog] = useState([]);     
  
  const [formData, setFormData] = useState({
    animalId: "", petName: "", ownerName: "", ownerPhone: "", ownerAddress: "",
    visitDate: "", animalType: "Anjing", animalAge: "", 
    weight: "", temp: "", bpm: "", diagnosis: "", price: ""
  });
  
  const [searchId, setSearchId] = useState("");
  const [records, setRecords] = useState([]);
  const [adminPendingList, setAdminPendingList] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    const savedData = localStorage.getItem("offChainDB");
    const savedLog = localStorage.getItem("activityLog"); 
    if (savedData) setLocalDatabase(JSON.parse(savedData));
    if (savedLog) setActivityLog(JSON.parse(savedLog));
  }, []);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  // --- LOG TRANSAKSI ---
  const logTransaction = (hash, action, detail) => {
    const newLog = {
      hash: hash || "0x000", // Pengaman kalau hash kosong
      action: action, detail: detail,
      timestamp: new Date().toLocaleString(), status: "Confirmed"
    };
    const updatedLog = [newLog, ...activityLog]; 
    setActivityLog(updatedLog);
    localStorage.setItem("activityLog", JSON.stringify(updatedLog)); 
  };

  // --- LOGIN --- 
  const handleLogin = async (role) => {
    if (!window.ethereum) return alert("Install MetaMask!");
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const wallet = accounts[0].toLowerCase();
      setAccount(wallet);

      if (role === 'doctor') {
        if (AUTHORIZED_DOCTORS[wallet]) {
          setUserRole('doctor'); setUserName(AUTHORIZED_DOCTORS[wallet]); setPage('dashboard');
        } else { alert("⛔ Anda bukan Dokter!"); setAccount(null); }
      } else if (role === 'admin') {
        if (AUTHORIZED_ADMINS[wallet]) {
          setUserRole('admin'); setUserName(AUTHORIZED_ADMINS[wallet]); setPage('dashboard');
        } else { alert("⛔ Anda bukan Admin!"); setAccount(null); }
      } else {
        setUserRole('patient'); setPage('dashboard');
      }
    } catch (error) { console.error(error); }
  };

  const logout = () => {
    setAccount(null); setUserRole(null); setPage("login"); setRecords([]); setAdminPendingList([]); setStatusMsg("");
  };

  // --- ADMIN LOAD (FIXED: MANUAL MAPPING) ---
  const loadAllPending = async () => {
    setStatusMsg("⏳ Sedang Scan Blockchain...");
    setAdminPendingList([]); 
    try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const contract = new ethers.Contract(CONTRACT_ADDRESS, PetMedicalRecordABI.abi, provider);
        
        if (!contract.getAllIds) { setStatusMsg("❌ JSON Basi!"); return; }

        const allIdsRaw = await contract.getAllIds();
        const allIds = Array.from(allIdsRaw).map(id => id.toString());

        if (allIds.length === 0) { setStatusMsg("⚠️ Blockchain Kosong."); return; }

        let pendingData = [];
        for (let id of allIds) {
            const data = await contract.getRecords(id);
            for (let idx = 0; idx < data.length; idx++) {
                const rec = data[idx];
                
                // 🔥 KITA AMBIL SATU-SATU (JANGAN PAKE SPREAD ...rec)
                if (Number(rec.status) === 0) { 
                    pendingData.push({ 
                        realId: id, 
                        index: idx, 
                        vetAddress: rec.vetAddress, // Ambil manual
                        recordHash: rec.recordHash, // Ambil manual
                        timestamp: Number(rec.timestamp),
                        displayPrice: ethers.formatEther(rec.price), 
                        statusInt: 0
                    });
                }
            }
        }
        
        if (pendingData.length === 0) setStatusMsg("✅ Tidak ada data pending.");
        else setStatusMsg("");
        setAdminPendingList(pendingData);

    } catch (e) { console.error(e); setStatusMsg("❌ Error Load Data."); }
  };

  // --- DOKTER INPUT ---
  const addRecord = async () => {
    if (!formData.price) return alert("Isi harganya!");
    try {
      setIsLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, PetMedicalRecordABI.abi, signer);

      const shortNote = `[${formData.visitDate}] ${formData.petName} - ${formData.diagnosis}`;
      const priceInDot = formData.price.replace(',', '.');

      const tx = await contract.addRecord(formData.animalId, shortNote, ethers.parseEther(priceInDot));
      await tx.wait();

      const newData = { ...formData, price: priceInDot + " ETH", timestamp: new Date().toLocaleString(), txHash: tx.hash, vet: userName };
      const updatedDB = [...localDatabase, newData];
      setLocalDatabase(updatedDB);
      localStorage.setItem("offChainDB", JSON.stringify(updatedDB)); 
      
      logTransaction(tx.hash, "📝 Input Data Medis", `ID: ${formData.animalId} | ${formData.petName}`);

      alert("✅ Terkirim ke Admin!");
      setFormData({ animalId: "", petName: "", ownerName: "", ownerPhone: "", ownerAddress: "", visitDate: "", animalType: "Anjing", animalAge: "", weight: "", temp: "", bpm: "", diagnosis: "", price: "" });

    } catch (e) { console.error(e); alert("Gagal input."); } 
    finally { setIsLoading(false); }
  };

  // --- VERIFIKASI ADMIN ---
  const verifyRecord = async (id, index, isApprove) => {
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, PetMedicalRecordABI.abi, signer);
      let tx;
      if (isApprove) tx = await contract.approveRecord(id, index);
      else tx = await contract.rejectRecord(id, index);
      await tx.wait();
      logTransaction(tx.hash, isApprove ? "✅ Approve Data" : "❌ Reject Data", `ID Pasien: ${id}`);
      alert("✅ Berhasil Diproses!");
      loadAllPending(); 
    } catch (e) { console.error(e); alert("Gagal verifikasi."); }
  };

  // --- BAYAR ---
  const payBill = async (index, price) => {
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, PetMedicalRecordABI.abi, signer);
      const tx = await contract.payBill(searchId, index, { value: price }); 
      await tx.wait();
      logTransaction(tx.hash, "💳 Pembayaran Tagihan", `ID: ${searchId}`);
      alert("🎉 LUNAS!");
      getRecords(); 
    } catch (e) { console.error(e); alert("Gagal bayar."); }
  };

  // --- SEARCH ---
  const getRecords = async () => {
    if(!searchId) return alert("Masukan ID!");
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, PetMedicalRecordABI.abi, provider);
      const data = await contract.getRecords(searchId);
      
      const cleanData = data.map((rec, index) => ({
        vetAddress: rec.vetAddress, recordHash: rec.recordHash, timestamp: Number(rec.timestamp),
        price: rec.price, displayPrice: ethers.formatEther(rec.price), statusInt: Number(rec.status),
        realId: searchId, index: index
      }));
      setRecords(cleanData); 
    } catch (e) { alert("Data tidak ditemukan."); }
  };

  const downloadExcel = () => {
    const ws = XLSX.utils.json_to_sheet(localDatabase);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Rekam Medis");
    XLSX.writeFile(wb, "Laporan_Klinik.xlsx");
  };

  // ==========================================
  // VIEW START
  // ==========================================
    if (page === 'login') {
    return (
      <div className="container" style={{textAlign:'center'}}>
        <h1>🏥 Portal Klinik Hewan Blockchain</h1>
        <p style={{fontSize: '1.1rem', color: '#666'}}>
          Sistem Rekam Medis Terdesentralisasi Aman & Transparan
        </p>
        
        <div className="login-grid">
          {/* DOKTER */}
          <div className="login-card" onClick={() => handleLogin('doctor')}>
            <span className="login-icon">👨‍⚕️</span>
            <span className="login-title">DOKTER</span>
            <span className="login-desc">Login untuk input diagnosa & data medis pasien.</span>
            <button className="btn-save">Masuk</button>
          </div>

          {/* ADMIN */}
          <div className="login-card" onClick={() => handleLogin('admin')}>
            <span className="login-icon">👩‍💼</span>
            <span className="login-title">ADMIN</span>
            <span className="login-desc">Login untuk Approval & Laporan Keuangan.</span>
            <button className="btn-save">Masuk</button>
          </div>

          {/* PASIEN */}
          <div className="login-card" onClick={() => handleLogin('patient')}>
            <span className="login-icon">🐈</span>
            <span className="login-title">PASIEN</span>
            <span className="login-desc">Login untuk melihat riwayat & bayar tagihan.</span>
            <button className="btn-search">Masuk</button>
          </div>
        </div>
        
        <p style={{marginTop: '50px', fontSize: '0.8rem', opacity: 0.6}}>
          Powered by Ethereum Ganache & React Vite
        </p>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'20px'}}>
        <div className="doctor-badge">{userRole === 'doctor' ? `👨‍⚕️ ${userName}` : userRole === 'admin' ? `👩‍💼 ${userName}` : '🐈 Mode Pasien'} | {account ? account.substring(0,6) : "..."}...</div>
        <button onClick={logout} style={{background:'#e74c3c', color:'white', border:'none', padding:'8px 15px', borderRadius:'5px', cursor:'pointer'}}>🚪 Logout</button>
      </div>

      {/* DOKTER */}
      {userRole === 'doctor' && (
        <div className="glass-card">
          <h3 style={{marginTop:0, textAlign:'center'}}>📝 Input Data Medis</h3>
          <div style={{background:'#f8f9fa', padding:'20px', borderRadius:'15px', marginBottom:'20px'}}>
            <div className="form-grid">
                <div><label>ID Pasien</label><input name="animalId" value={formData.animalId} onChange={handleChange} placeholder="..." style={{fontWeight:'bold', color:'blue'}}/></div>
                <div><label>Nama Hewan</label><input name="petName" value={formData.petName} onChange={handleChange} placeholder="..." /></div>
            </div>
            <div className="form-grid">
                <div><label>Nama Pemilik</label><input name="ownerName" value={formData.ownerName} onChange={handleChange} /></div>
                <div><label>No. HP</label><input name="ownerPhone" value={formData.ownerPhone} onChange={handleChange} /></div>
            </div>
            <div className="full-width"><label>Alamat</label><input name="ownerAddress" value={formData.ownerAddress} onChange={handleChange} /></div>
          </div>
          <div className="form-grid">
            <div><label>Tanggal</label><input type="date" name="visitDate" value={formData.visitDate} onChange={handleChange}/></div>
            <div style={{display:'flex', gap:'10px'}}>
                <div style={{flex:1}}><label>Jenis</label><select name="animalType" value={formData.animalType} onChange={handleChange}><option>Anjing</option><option>Kucing</option></select></div>
                <div style={{flex:1}}><label>Umur</label><input name="animalAge" placeholder="2 Thn" value={formData.animalAge} onChange={handleChange}/></div>
            </div>
          </div>
          <div className="three-cols full-width" style={{marginBottom:'10px'}}>
            <input placeholder="Berat (kg)" name="weight" value={formData.weight} onChange={handleChange} />
            <input placeholder="Suhu (C)" name="temp" value={formData.temp} onChange={handleChange} />
            <input placeholder="BPM" name="bpm" value={formData.bpm} onChange={handleChange} />
          </div>
          <textarea name="diagnosis" placeholder="Diagnosa..." value={formData.diagnosis} onChange={handleChange} style={{width:'100%', height:'80px'}}/>
          <div style={{marginTop:'10px', background:'#e3f2fd', padding:'10px', borderRadius:'5px'}}>
            <label>💰 Tagihan (ETH)</label><input name="price" placeholder="0.01" value={formData.price} onChange={handleChange} />
          </div>
          <button className="btn-submit" onClick={addRecord} disabled={isLoading}>{isLoading ? "PROSES..." : "KIRIM KE ADMIN"}</button>
        </div>
      )}

      {/* --- ADMIN DASHBOARD --- */}
      {userRole === 'admin' && (
        <div>
            {/* 1. PANEL PERSETUJUAN */}
            <div className="glass-card" style={{borderColor:'#7c3aed', borderWidth:'2px', textAlign:'center', marginBottom:'30px'}}>
                <h3 style={{color:'#7c3aed'}}>👩‍💼 Panel Persetujuan Admin</h3>
                <div style={{marginBottom:'20px'}}>
                    <button onClick={downloadExcel} style={{fontSize:'0.9rem', background:'#10b981', color:'white', border:'none', padding:'8px 15px', borderRadius:'5px', cursor:'pointer', marginRight:'10px'}}>📥 Excel</button>
                    <button onClick={loadAllPending} style={{fontSize:'0.9rem', background:'#f59e0b', color:'white', border:'none', padding:'8px 15px', borderRadius:'5px', cursor:'pointer'}}>🔄 SCAN DATA</button>
                </div>
                {statusMsg && <p style={{fontWeight:'bold', color:'#555'}}>{statusMsg}</p>}
                
                {adminPendingList.length > 0 && (
                    <div style={{textAlign:'left'}}>
                        {adminPendingList.map((rec, index) => (
                            <div key={index} className="history-card" style={{borderLeft: '6px solid #f59e0b', background:'#fffbeb'}}>
                                <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
                                    <div>
                                        <span style={{background:'#f59e0b', color:'white', padding:'2px 8px', borderRadius:'5px', fontSize:'0.7rem', fontWeight:'bold'}}>BUTUH APPROVAL</span>
                                        <h4 style={{margin:'5px 0', color:'#b45309'}}>{rec.recordHash}</h4>
                                        {/* 🔥 FIX ERROR: PAKE PENGAMAN || "" BIAR GAK CRASH */}
                                        <p style={{fontSize:'0.8rem', color:'#b45309'}}>ID: {rec.realId} | Vet: {(rec.vetAddress || "").substring(0,6)}...</p>
                                    </div>
                                    <div style={{textAlign:'right'}}>
                                        <p style={{fontWeight:'bold', fontSize:'1.1rem', margin:'0 0 10px 0'}}>{rec.displayPrice} ETH</p>
                                        <div style={{display:'flex', gap:'5px'}}>
                                            <button onClick={() => verifyRecord(rec.realId, rec.index, true)} style={{background:'#10b981', color:'white', border:'none', padding:'8px', borderRadius:'5px', cursor:'pointer'}}>✅</button>
                                            <button onClick={() => verifyRecord(rec.realId, rec.index, false)} style={{background:'#ef4444', color:'white', border:'none', padding:'8px', borderRadius:'5px', cursor:'pointer'}}>❌</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* 2. RIWAYAT AKTIVITAS */}
            <div className="glass-card" style={{marginTop: '30px', background:'#1e293b', color:'white'}}>
                <h3 style={{color: '#94a3b8', borderBottom:'1px solid #334155', paddingBottom:'10px'}}>🔗 Riwayat Aktivitas (Log)</h3>
                
                {activityLog.length === 0 ? (
                    <p style={{color:'#64748b', fontStyle:'italic', textAlign:'center'}}>Belum ada aktivitas transaksi.</p>
                ) : (
                    <div style={{maxHeight:'300px', overflowY:'auto'}}>
                        {activityLog.map((log, index) => (
                            <div key={index} style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 0', borderBottom: '1px solid #334155'}}>
                                <div style={{display: 'flex', alignItems: 'center', gap: '15px'}}>
                                    <div style={{width: '35px', height: '35px', borderRadius: '50%', background: '#059669', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center'}}>✓</div>
                                    <div>
                                        <h4 style={{margin: 0, color: '#f1f5f9'}}>{log.action}</h4>
                                        <p style={{margin: '5px 0 0 0', fontSize: '0.8rem', color: '#94a3b8'}}>{log.timestamp}</p>
                                    </div>
                                </div>
                                <div style={{textAlign: 'right'}}>
                                    <p style={{margin: 0, fontSize: '0.85rem', fontWeight: 'bold', color: '#cbd5e1'}}>{log.detail}</p>
                                    {/* 🔥 FIX ERROR: PAKE PENGAMAN || "" BIAR GAK CRASH */}
                                    <span style={{fontSize: '0.75rem', color: '#64748b', fontFamily:'monospace'}}>Hash: {(log.hash || "").substring(0, 8)}...</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
      )}

      {/* DASHBOARD PENCARIAN */}
      <div style={{marginTop: '30px'}}>
        <h3>🔍 Verifikasi Manual / Cek Tagihan</h3>
        <div style={{display:'flex', gap:'10px'}}>
          <input placeholder="Masukan ID Hewan" value={searchId} onChange={(e) => setSearchId(e.target.value)} style={{flex:1}}/>
          <button className="btn-search" onClick={getRecords} style={{width:'100px'}}>Cari</button>
        </div>

        {records.length > 0 && (
          <div style={{marginTop:'20px'}}>
            {records.map((rec, index) => {
               // Logic Warna
               let statusText = '⏳ PENDING'; let statusColor = '#f59e0b';
               if(rec.statusInt === 1) { statusText = '✅ APPROVED'; statusColor = '#3b82f6'; }
               if(rec.statusInt === 2) { statusText = '❌ REJECTED'; statusColor = '#ef4444'; }
               if(rec.statusInt === 3) { statusText = '🎉 LUNAS'; statusColor = '#10b981'; }

               if (userRole === 'patient' && rec.statusInt === 2) return null;

               return (
               <div key={index} className="history-card" style={{borderLeft: userRole === 'admin' ? `6px solid ${statusColor}` : '6px solid #cbd5e1', padding:'20px', background:'white', borderRadius:'12px', marginBottom:'15px', boxShadow:'0 4px 6px rgba(0,0,0,0.05)'}}>
                 <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:'20px'}}>
                    <div style={{flex: 1}}>
                        {userRole === 'admin' && <span style={{background:statusColor, color:'white', padding:'4px 10px', borderRadius:'20px', fontSize:'0.7rem', fontWeight:'bold'}}>{statusText}</span>}
                        <h4 style={{marginTop:'10px', fontSize:'1.1rem', color:'#334155'}}>{rec.recordHash}</h4>
                        {/* 🔥 FIX ERROR: PAKE PENGAMAN || "" BIAR GAK CRASH */}
                        {userRole !== 'admin' && <p style={{fontSize:'0.8rem', color:'#64748b'}}>Vet: {(rec.vetAddress || "").substring(0,6)}...</p>}
                    </div>
                    <div style={{flexShrink: 0, textAlign:'right'}}>
                        <p style={{fontWeight:'bold', fontSize:'1.1rem', margin:'0 0 10px 0'}}>{rec.displayPrice} ETH</p>
                        {/* TOMBOL2 */}
                        {userRole === 'admin' && rec.statusInt === 0 && (
                            <div style={{display:'flex', gap:'5px'}}>
                                <button onClick={() => verifyRecord(searchId, index, true)} style={{background:'#10b981', color:'white', border:'none', padding:'8px', borderRadius:'5px', cursor:'pointer'}}>✅</button>
                                <button onClick={() => verifyRecord(searchId, index, false)} style={{background:'#ef4444', color:'white', border:'none', padding:'8px', borderRadius:'5px', cursor:'pointer'}}>❌</button>
                            </div>
                        )}
                        {userRole === 'patient' && rec.statusInt === 1 && (
                            <button onClick={() => payBill(index, rec.price)} style={{background:'#2563eb', color:'white', border:'none', padding:'10px 20px', borderRadius:'8px', fontWeight:'bold', cursor:'pointer'}}>💳 BAYAR SEKARANG</button>
                        )}
                        {userRole === 'patient' && rec.statusInt === 3 && (
                            <span style={{color:'#10b981', fontWeight:'bold', border:'1px solid #10b981', padding:'5px 10px', borderRadius:'5px'}}>LUNAS</span>
                        )}
                        {userRole !== 'admin' && rec.statusInt === 0 && <span style={{fontSize:'0.8rem', color:'#94a3b8', fontStyle:'italic'}}>Menunggu konfirmasi...</span>}
                    </div>
                 </div>
               </div>
            )})}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;