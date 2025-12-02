// ==================== إعدادات النظام ====================
const SECURITY_CONFIG = {
    PASSWORD: "780431",
    MAX_ATTEMPTS: 5,
    SESSION_TIMEOUT: 30,
    BLOCK_TIME: 15
};

const FIREBASE_CONFIG = {
    mainDb: "https://amprousers-default-rtdb.firebaseio.com",
    authToken: "1hI1zkAiGvtkQEXwlbV8bm63qgtcIiythBTK5Z3I",
    db1: "https://amprofixwatool-default-rtdb.firebaseio.com/users.json",
    db2: "https://hiprotool-aa3f6-default-rtdb.firebaseio.com/users.json"
};

// متغيرات النظام
let loginAttempts = 0;
let sessionStartTime = null;
let sessionTimer = null;
let blockedUntil = null;

// ==================== تهيئة الصفحة ====================
document.addEventListener('DOMContentLoaded', function() {
    checkBlockStatus();
    
    // زر إظهار/إخفاء كلمة المرور
    document.getElementById('togglePassword').addEventListener('click', function() {
        const passwordInput = document.getElementById('passwordInput');
        const icon = this.querySelector('i');
        
        if (passwordInput.type === 'password') {
            passwordInput.type = 'text';
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
        } else {
            passwordInput.type = 'password';
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
        }
    });
    
    // تعيين تاريخ اليوم
    const dateInput = document.getElementById('expiryDate');
    if (dateInput) {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        dateInput.value = `${year}-${month}-${day}`;
    }
    
    updateAttemptsDisplay();
    checkLoginStatus();
});

// ==================== نظام الحماية ====================
function checkBlockStatus() {
    const blocked = localStorage.getItem('system_blocked');
    if (blocked) {
        const blockData = JSON.parse(blocked);
        const now = new Date().getTime();
        
        if (now < blockData.until) {
            blockedUntil = blockData.until;
            const remaining = Math.ceil((blockData.until - now) / 60000);
            showBlockedMessage(remaining);
            return true;
        } else {
            localStorage.removeItem('system_blocked');
            localStorage.removeItem('login_attempts');
        }
    }
    
    const attempts = localStorage.getItem('login_attempts');
    if (attempts) {
        loginAttempts = parseInt(attempts);
        updateAttemptsDisplay();
    }
    
    return false;
}

function showBlockedMessage(minutes) {
    const loginScreen = document.getElementById('loginScreen');
    loginScreen.innerHTML = `
        <div class="login-container">
            <div class="login-card">
                <div class="text-center mb-4">
                    <i class="fas fa-ban fa-4x text-danger"></i>
                    <h2 class="mt-3">النظام مغلق مؤقتاً</h2>
                    <p class="text-muted">تم تجاوز عدد المحاولات المسموحة</p>
                </div>
                
                <div class="alert alert-danger">
                    <h4><i class="fas fa-exclamation-triangle"></i> تم حظر النظام</h4>
                    <p class="mb-0">
                        النظام مغلق مؤقتاً بسبب محاولات دخول متكررة غير صحيحة.
                        سيتم فتح النظام بعد: <strong>${minutes} دقيقة</strong>
                    </p>
                </div>
                
                <div class="text-center mt-4">
                    <button class="btn btn-outline-primary" onclick="location.reload()">
                        <i class="fas fa-redo"></i> تحديث الصفحة
                    </button>
                </div>
            </div>
        </div>
    `;
}

function login() {
    const passwordInput = document.getElementById('passwordInput');
    const password = passwordInput.value.trim();
    
    if (checkBlockStatus()) return;
    
    if (password === SECURITY_CONFIG.PASSWORD) {
        successfulLogin();
    } else {
        failedLogin();
    }
}

function successfulLogin() {
    loginAttempts = 0;
    localStorage.removeItem('login_attempts');
    localStorage.removeItem('system_blocked');
    
    sessionStartTime = new Date();
    localStorage.setItem('session_start', sessionStartTime.getTime());
    
    document.getElementById('loginScreen').style.display = 'none';
    
    const mainContent = document.getElementById('mainContent');
    mainContent.classList.remove('d-none');
    mainContent.classList.add('fade-in-up');
    
    const loginTime = document.getElementById('loginTime');
    if (loginTime) {
        loginTime.textContent = sessionStartTime.toLocaleString();
    }
    
    startSessionTimer();
    
    setTimeout(() => {
        loadLicenses();
        updateStat(1);
        updateStat(2);
    }, 500);
    
    localStorage.setItem('logged_in', 'true');
    showToast('مرحباً!', 'تم الدخول إلى النظام بنجاح', 'success');
}

function failedLogin() {
    loginAttempts++;
    localStorage.setItem('login_attempts', loginAttempts.toString());
    updateAttemptsDisplay();
    
    const passwordInput = document.getElementById('passwordInput');
    passwordInput.classList.add('error-shake');
    passwordInput.value = '';
    passwordInput.focus();
    
    setTimeout(() => {
        passwordInput.classList.remove('error-shake');
    }, 500);
    
    if (loginAttempts >= SECURITY_CONFIG.MAX_ATTEMPTS) {
        blockSystem();
    } else {
        showToast('خطأ', 'كلمة مرور غير صحيحة', 'error');
    }
}

function updateAttemptsDisplay() {
    const attemptsLeft = SECURITY_CONFIG.MAX_ATTEMPTS - loginAttempts;
    const progressWidth = (attemptsLeft / SECURITY_CONFIG.MAX_ATTEMPTS) * 100;
    
    const attemptsElement = document.getElementById('attemptsLeft');
    const progressElement = document.getElementById('attemptsProgress');
    const infoElement = document.getElementById('attemptsInfo');
    
    if (attemptsElement) attemptsElement.textContent = attemptsLeft;
    if (progressElement) {
        progressElement.style.width = `${progressWidth}%`;
        if (attemptsLeft <= 1) {
            progressElement.classList.remove('bg-success', 'bg-warning');
            progressElement.classList.add('bg-danger');
        } else if (attemptsLeft <= 2) {
            progressElement.classList.remove('bg-success', 'bg-danger');
            progressElement.classList.add('bg-warning');
        } else {
            progressElement.classList.remove('bg-warning', 'bg-danger');
            progressElement.classList.add('bg-success');
        }
    }
}

function blockSystem() {
    const blockTime = new Date();
    blockTime.setMinutes(blockTime.getMinutes() + SECURITY_CONFIG.BLOCK_TIME);
    blockedUntil = blockTime.getTime();
    
    const blockData = {
        until: blockedUntil,
        timestamp: new Date().getTime()
    };
    
    localStorage.setItem('system_blocked', JSON.stringify(blockData));
    location.reload();
}

function startSessionTimer() {
    let timeLeft = SECURITY_CONFIG.SESSION_TIMEOUT * 60;
    
    sessionTimer = setInterval(() => {
        timeLeft--;
        
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        
        const timerElement = document.getElementById('sessionTimer');
        if (timerElement) {
            timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            
            timerElement.classList.remove('session-warning', 'session-danger');
            if (timeLeft <= 60) {
                timerElement.classList.add('session-danger');
            } else if (timeLeft <= 300) {
                timerElement.classList.add('session-warning');
            }
        }
        
        if (timeLeft <= 0) {
            clearInterval(sessionTimer);
            logout(true);
        }
    }, 1000);
}

function logout(timeout = false) {
    if (sessionTimer) clearInterval(sessionTimer);
    
    localStorage.removeItem('logged_in');
    localStorage.removeItem('session_start');
    
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('mainContent').classList.add('d-none');
    document.getElementById('mainContent').classList.remove('fade-in-up');
    
    document.getElementById('passwordInput').value = '';
    
    if (timeout) {
        loginAttempts = 0;
        localStorage.removeItem('login_attempts');
        updateAttemptsDisplay();
        showToast('انتهت الجلسة', 'تم تسجيل الخروج بسبب انتهاء الوقت', 'warning');
    }
}

function toggleHint() {
    const hint = document.getElementById('hint');
    const button = event.target;
    
    if (hint.classList.contains('hint-hidden')) {
        hint.classList.remove('hint-hidden');
        hint.textContent = '780431';
        button.textContent = 'إخفاء';
    } else {
        hint.classList.add('hint-hidden');
        hint.textContent = '••••••';
        button.textContent = 'إظهار';
    }
}

function showForgotPassword() {
    const modal = new bootstrap.Modal(document.getElementById('forgotPasswordModal'));
    modal.show();
}

function checkLoginStatus() {
    const loggedIn = localStorage.getItem('logged_in');
    const sessionStart = localStorage.getItem('session_start');
    
    if (loggedIn === 'true' && sessionStart) {
        const sessionTime = parseInt(sessionStart);
        const now = new Date().getTime();
        const sessionAge = (now - sessionTime) / 60000;
        
        if (sessionAge < SECURITY_CONFIG.SESSION_TIMEOUT) {
            successfulLogin();
        } else {
            localStorage.removeItem('logged_in');
            localStorage.removeItem('session_start');
        }
    }
}

// ==================== دوال Firebase ====================
async function updateStat(dbNumber) {
    try {
        const url = dbNumber === 1 ? FIREBASE_CONFIG.db1 : FIREBASE_CONFIG.db2;
        const response = await fetch(url);
        const data = await response.json();
        
        const count = data ? Object.keys(data).length : 0;
        document.getElementById(`stat${dbNumber}`).textContent = count.toLocaleString();
        
        showToast('تم التحديث', `قاعدة ${dbNumber}: ${count} مستخدم`, 'success');
    } catch (error) {
        showToast('خطأ', `فشل تحديث قاعدة ${dbNumber}: ${error.message}`, 'error');
    }
}

async function createLicense() {
    const key = document.getElementById('licenseKey').value.trim();
    const user = document.getElementById('userName').value.trim();
    const date = document.getElementById('expiryDate').value;
    
    if (!key || !user || !date) {
        showToast('تحذير', 'يرجى ملء جميع الحقول', 'warning');
        return;
    }
    
    if (key.length < 5) {
        showToast('تحذير', 'مفتاح الترخيص يجب أن يكون 5 أحرف على الأقل', 'warning');
        return;
    }
    
    const licenseData = {
        createdAt: new Date().toISOString(),
        expiresAt: date,
        hwid: "",
        notes: "تم الإنشاء عبر تطبيق الويب",
        used: false,
        userName: user,
        lastUpdated: new Date().toISOString()
    };
    
    try {
        const url = `${FIREBASE_CONFIG.mainDb}/license_keys/${encodeURIComponent(key)}.json?auth=${FIREBASE_CONFIG.authToken}`;
        const response = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(licenseData)
        });
        
        if (response.ok) {
            showToast('نجاح', '✅ تم إنشاء الترخيص بنجاح', 'success');
            document.getElementById('licenseKey').value = '';
            document.getElementById('userName').value = '';
            await loadLicenses();
        } else {
            showToast('خطأ', '❌ فشل إنشاء الترخيص', 'error');
        }
    } catch (error) {
        showToast('خطأ', `❌ حدث خطأ: ${error.message}`, 'error');
    }
}

async function loadLicenses() {
    const loading = document.getElementById('loading');
    const licensesList = document.getElementById('licensesList');
    
    loading.style.display = 'block';
    licensesList.style.display = 'none';
    
    try {
        const url = `${FIREBASE_CONFIG.mainDb}/license_keys.json?auth=${FIREBASE_CONFIG.authToken}`;
        const response = await fetch(url);
        
        if (!response.ok) throw new Error(`فشل التحميل: ${response.status}`);
        
        const data = await response.json();
        let html = '';
        let totalCount = 0;
        
        if (data && typeof data === 'object') {
            const licensesArray = Object.entries(data).map(([key, value]) => ({
                key,
                ...value,
                createdAt: value.createdAt || ''
            }));
            
            licensesArray.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            
            licensesArray.forEach(license => {
                totalCount++;
                const isUsed = license.used === true;
                const statusClass = isUsed ? 'used' : '';
                const statusText = isUsed ? 'مستخدم' : 'نشط';
                const statusColor = isUsed ? 'danger' : 'success';
                const statusIcon = isUsed ? 'fa-ban' : 'fa-check-circle';
                
                const date = license.expiresAt ? new Date(license.expiresAt) : null;
                const isExpired = date && date < new Date();
                
                html += `
                    <div class="license-item ${statusClass} fade-in">
                        <div class="row">
                            <div class="col-8">
                                <h6><i class="fas fa-key"></i> ${license.key}</h6>
                                <p class="mb-1"><i class="fas fa-user"></i> ${license.userName || 'غير محدد'}</p>
                                <p class="mb-1">
                                    <i class="fas fa-calendar ${isExpired ? 'text-warning' : ''}"></i>
                                    ${license.expiresAt || 'لا يوجد تاريخ'}
                                    ${isExpired ? ' (منتهي)' : ''}
                                </p>
                            </div>
                            <div class="col-4 text-end">
                                <span class="badge bg-${statusColor}">
                                    <i class="fas ${statusIcon}"></i> ${statusText}
                                </span>
                                ${isExpired ? '<br><span class="badge bg-warning mt-1">منتهي</span>' : ''}
                            </div>
                        </div>
                    </div>
                `;
            });
        }
        
        if (totalCount === 0) {
            html = `
                <div class="text-center py-5">
                    <i class="fas fa-inbox fa-3x text-muted mb-3"></i>
                    <p class="text-muted">لا توجد تراخيص في الوقت الحالي</p>
                </div>
            `;
        }
        
        licensesList.innerHTML = html;
        document.getElementById('totalLicenses').textContent = totalCount.toLocaleString();
        
    } catch (error) {
        licensesList.innerHTML = `
            <div class="alert alert-danger">
                <i class="fas fa-exclamation-triangle"></i>
                <strong>خطأ في التحميل:</strong> ${error.message}
            </div>
        `;
    } finally {
        loading.style.display = 'none';
        licensesList.style.display = 'block';
    }
}

function searchLicenses() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
    const licenseItems = document.querySelectorAll('.license-item');
    
    if (!searchTerm) {
        licenseItems.forEach(item => item.style.display = 'block');
        return;
    }
    
    let visibleCount = 0;
    
    licenseItems.forEach(item => {
        const text = item.textContent.toLowerCase();
        if (text.includes(searchTerm)) {
            item.style.display = 'block';
            visibleCount++;
        } else {
            item.style.display = 'none';
        }
    });
}

function refreshAll() {
    loadLicenses();
    updateStat(1);
    updateStat(2);
    showToast('تحديث', 'جاري تحديث جميع البيانات...', 'info');
}

// ==================== دوال المساعدة ====================
function showToast(title, message, type = 'info') {
    // إنشاء toast ديناميكي
    const toastHtml = `
        <div class="toast align-items-center text-white bg-${type === 'success' ? 'success' : type === 'error' ? 'danger' : type === 'warning' ? 'warning' : 'primary'} border-0"
             role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body">
                    <strong>${title}:</strong> ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
            </div>
        </div>
    `;
    
    // إضافة إلى body
    const toastContainer = document.createElement('div');
    toastContainer.className = 'position-fixed bottom-0 end-0 p-3';
    toastContainer.style.zIndex = '9999';
    toastContainer.innerHTML = toastHtml;
    document.body.appendChild(toastContainer);
    
    // إظهار toast
    const toastElement = toastContainer.querySelector('.toast');
    const toast = new bootstrap.Toast(toastElement, { delay: 3000 });
    toast.show();
    
    // إزالة بعد الإخفاء
    toastElement.addEventListener('hidden.bs.toast', function () {
        document.body.removeChild(toastContainer);
    });
}