// ============================================
// FIREBASE CONFIGURATION
// ============================================

// PASTE YOUR FIREBASE CONFIG HERE (from Step 2)
const firebaseConfig = {
    apiKey: "AIzaSyBW_9Tl7-Qbi7zXrsSMNW0LN5umLuyLZ5I",
    authDomain: "sales-analytics-3e0c9.firebaseapp.com",
    projectId: "sales-analytics-3e0c9",
    storageBucket: "sales-analytics-3e0c9.firebasestorage.app",
    messagingSenderId: "1058325084027",
    appId: "1:1058325084027:web:99873a760220f06c7b6fde",
    measurementId: "G-X7K29J8WQY"
  };

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// ============================================
// GLOBAL VARIABLES
// ============================================

let salesData = [];
let currentUser = null;
let currentReport = {
    totalRevenue: 0,
    totalOrders: 0,
    bestProduct: '',
    topCity: ''
};

// ============================================
// AUTHENTICATION
// ============================================

// Tab switching
document.getElementById('loginTab').addEventListener('click', () => {
    document.getElementById('loginTab').classList.add('active');
    document.getElementById('registerTab').classList.remove('active');
    document.getElementById('loginForm').style.display = 'flex';
    document.getElementById('registerForm').style.display = 'none';
});

document.getElementById('registerTab').addEventListener('click', () => {
    document.getElementById('registerTab').classList.add('active');
    document.getElementById('loginTab').classList.remove('active');
    document.getElementById('registerForm').style.display = 'flex';
    document.getElementById('loginForm').style.display = 'none';
});

// Login
document.getElementById('loginBtn').addEventListener('click', async () => {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
        document.getElementById('authError').textContent = '';
    } catch (error) {
        document.getElementById('authError').textContent = error.message;
    }
});

// Register
document.getElementById('registerBtn').addEventListener('click', async () => {
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    
    if (password !== confirmPassword) {
        document.getElementById('authError').textContent = 'Passwords do not match!';
        return;
    }
    
    if (password.length < 6) {
        document.getElementById('authError').textContent = 'Password must be at least 6 characters!';
        return;
    }
    
    try {
        await auth.createUserWithEmailAndPassword(email, password);
        document.getElementById('authError').textContent = '';
    } catch (error) {
        document.getElementById('authError').textContent = error.message;
    }
});

// Logout
document.getElementById('logoutBtn').addEventListener('click', () => {
    auth.signOut();
});

// Auth state observer
auth.onAuthStateChanged((user) => {
    if (user) {
        // User logged in
        currentUser = user;
        document.getElementById('authScreen').style.display = 'none';
        document.getElementById('dashboardScreen').style.display = 'block';
        document.getElementById('userEmail').textContent = user.email;
        loadSavedReports();
    } else {
        // User logged out
        currentUser = null;
        document.getElementById('authScreen').style.display = 'flex';
        document.getElementById('dashboardScreen').style.display = 'none';
    }
});

// ============================================
// CSV UPLOAD AND ANALYSIS
// ============================================

const fileInput = document.getElementById('csvfile');

fileInput.addEventListener('change', function(event) {
    const file = event.target.files[0];
    
    if (file) {
        Papa.parse(file, {
            header: true,
            dynamicTyping: true,
            complete: function(results) {
                salesData = results.data;
                document.getElementById('summary').style.display = 'block';
                document.getElementById('saveReportBtn').style.display = 'inline-block';
                calculateSummary();
            },
            error: function(error) {
                alert('Error reading file: ' + error.message);
            }
        });
    }
});

function calculateSummary() {
    let totalRevenue = 0;
    
    salesData.forEach(row => {
        if (row.Price && row.Quantity) {
            totalRevenue += row.Price * row.Quantity;
        }
    });
    
    let totalOrders = salesData.length;
    
    let productRevenue = {};
    salesData.forEach(row => {
        if (row.Product && row.Price && row.Quantity) {
            let revenue = row.Price * row.Quantity;
            if (productRevenue[row.Product]) {
                productRevenue[row.Product] += revenue;
            } else {
                productRevenue[row.Product] = revenue;
            }
        }
    });
    
    let bestProduct = '';
    let maxProductRevenue = 0;
    for (let product in productRevenue) {
        if (productRevenue[product] > maxProductRevenue) {
            maxProductRevenue = productRevenue[product];
            bestProduct = product;
        }
    }
    
    let cityRevenue = {};
    salesData.forEach(row => {
        if (row.City && row.Price && row.Quantity) {
            let revenue = row.Price * row.Quantity;
            if (cityRevenue[row.City]) {
                cityRevenue[row.City] += revenue;
            } else {
                cityRevenue[row.City] = revenue;
            }
        }
    });
    
    let topCity = '';
    let maxCityRevenue = 0;
    for (let city in cityRevenue) {
        if (cityRevenue[city] > maxCityRevenue) {
            maxCityRevenue = cityRevenue[city];
            topCity = city;
        }
    }
    
    // Update display
    document.getElementById('totalRevenue').textContent = '₹' + totalRevenue.toLocaleString();
    document.getElementById('totalOrders').textContent = totalOrders;
    document.getElementById('bestProduct').textContent = bestProduct;
    document.getElementById('topCity').textContent = topCity;
    
    // Store in current report
    currentReport = {
        totalRevenue: totalRevenue,
        totalOrders: totalOrders,
        bestProduct: bestProduct,
        topCity: topCity,
        timestamp: new Date()
    };
}

// ============================================
// SAVE REPORT TO FIREBASE
// ============================================

document.getElementById('saveReportBtn').addEventListener('click', async () => {
    if (!currentUser) {
        alert('Please login first!');
        return;
    }
    
    if (currentReport.totalOrders === 0) {
        alert('Please upload and analyze a CSV file first!');
        return;
    }
    
    try {
        await db.collection('reports').add({
            userId: currentUser.uid,
            userEmail: currentUser.email,
            ...currentReport,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        alert('✅ Report saved successfully!');
        loadSavedReports();
    } catch (error) {
        alert('Error saving report: ' + error.message);
    }
});

// ============================================
// LOAD SAVED REPORTS
// ============================================

async function loadSavedReports() {
    if (!currentUser) return;
    
    try {
        const snapshot = await db.collection('reports')
            .where('userId', '==', currentUser.uid)
            .orderBy('createdAt', 'desc')
            .limit(10)
            .get();
        
        const reportsList = document.getElementById('reportsList');
        reportsList.innerHTML = '';
        
        if (snapshot.empty) {
            reportsList.innerHTML = '<p style="text-align: center; color: #666;">No saved reports yet. Upload a CSV and click "Save Report"!</p>';
            document.getElementById('savedReports').style.display = 'block';
            return;
        }
        
        snapshot.forEach((doc) => {
            const report = doc.data();
            const reportItem = document.createElement('div');
            reportItem.className = 'report-item';
            
            const date = report.createdAt ? report.createdAt.toDate().toLocaleDateString() : 'N/A';
            
            reportItem.innerHTML = `
                <div class="report-info">
                    <h3>Report from ${date}</h3>
                    <p>Revenue: ₹${report.totalRevenue.toLocaleString()} | Orders: ${report.totalOrders} | Top Product: ${report.bestProduct}</p>
                </div>
                <div class="report-actions">
                    <button class="load-btn" onclick="loadReport('${doc.id}')">📂 Load</button>
                    <button class="delete-btn" onclick="deleteReport('${doc.id}')">🗑️ Delete</button>
                </div>
            `;
            
            reportsList.appendChild(reportItem);
        });
        
        document.getElementById('savedReports').style.display = 'block';
        
    } catch (error) {
        console.error('Error loading reports:', error);
    }
}

// ============================================
// LOAD SPECIFIC REPORT
// ============================================

async function loadReport(reportId) {
    try {
        const doc = await db.collection('reports').doc(reportId).get();
        
        if (doc.exists) {
            const report = doc.data();
            
            // Display data
            document.getElementById('totalRevenue').textContent = '₹' + report.totalRevenue.toLocaleString();
            document.getElementById('totalOrders').textContent = report.totalOrders;
            document.getElementById('bestProduct').textContent = report.bestProduct;
            document.getElementById('topCity').textContent = report.topCity;
            
            document.getElementById('summary').style.display = 'block';
            
            alert('✅ Report loaded!');
        }
    } catch (error) {
        alert('Error loading report: ' + error.message);
    }
}

// ============================================
// DELETE REPORT
// ============================================

async function deleteReport(reportId) {
    if (!confirm('Are you sure you want to delete this report?')) {
        return;
    }
    
    try {
        await db.collection('reports').doc(reportId).delete();
        alert('✅ Report deleted!');
        loadSavedReports();
    } catch (error) {
        alert('Error deleting report: ' + error.message);
    }
}