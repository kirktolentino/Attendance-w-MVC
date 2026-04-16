// EduAttend - Main JavaScript

// Toggle sidebar for mobile
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('mobileOverlay');
    if (sidebar) sidebar.classList.toggle('open');
    if (overlay) overlay.classList.toggle('active');
}

// Toggle password visibility
function togglePassword(fieldId) {
    const input = document.getElementById(fieldId);
    const icon = document.getElementById(fieldId + '-icon');
    if (input && icon) {
        if (input.type === 'password') {
            input.type = 'text';
            icon.classList.replace('fa-eye', 'fa-eye-slash');
        } else {
            input.type = 'password';
            icon.classList.replace('fa-eye-slash', 'fa-eye');
        }
    }
}

// Filter table rows by search
function filterTable() {
    const input = document.getElementById('searchInput');
    const table = document.getElementById('attendanceTable');
    if (!input || !table) return;
    const filter = input.value.toLowerCase();
    const rows = table.getElementsByTagName('tr');
    for (let i = 1; i < rows.length; i++) {
        const text = rows[i].textContent.toLowerCase();
        rows[i].style.display = text.includes(filter) ? '' : 'none';
    }
}

/**
 * Preview avatar image client-side, then auto-submit form.
 * Shows a spinner while uploading.
 */
function previewAndSubmit(input, formId, previewId, placeholderId) {
    const file = input.files[0];
    if (!file) return;

    // Validate size (3 MB)
    if (file.size > 3 * 1024 * 1024) {
        showAvatarError('File is too large. Maximum size is 3 MB.');
        input.value = '';
        return;
    }

    // Validate type
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) {
        showAvatarError('Invalid file type. Please use JPG, PNG, GIF, or WebP.');
        input.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        const preview = document.getElementById(previewId);
        const placeholder = document.getElementById(placeholderId);

        if (preview) {
            preview.src = e.target.result;
            preview.style.display = 'block';
        }
        if (placeholder) placeholder.style.display = 'none';

        // Show uploading spinner
        const wrapper = document.getElementById('avatarWrapper');
        if (wrapper) {
            const spinner = document.createElement('div');
            spinner.className = 'avatar-uploading';
            spinner.id = 'avatarSpinner';
            spinner.innerHTML = '<i class="fas fa-spinner"></i>';
            wrapper.appendChild(spinner);
        }

        // Submit after a brief delay so preview renders
        setTimeout(() => {
            const form = document.getElementById(formId);
            if (form) form.submit();
        }, 300);
    };
    reader.readAsDataURL(file);
}

function showAvatarError(msg) {
    // Reuse existing flash or create temporary one
    let flash = document.getElementById('flashMessage');
    if (!flash) {
        flash = document.createElement('div');
        flash.id = 'flashMessage';
        flash.className = 'alert alert-error';
        flash.innerHTML = `<i class="fas fa-exclamation-circle"></i><span></span>
            <button class="alert-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
        const body = document.querySelector('.content-body');
        if (body) body.prepend(flash);
    }
    flash.querySelector('span').textContent = msg;
    flash.className = 'alert alert-error';
    setTimeout(() => flash && flash.remove(), 5000);
}

function confirmRemoveAvatar(formId) {
    if (confirm('Are you sure you want to remove your profile photo?')) {
        document.getElementById(formId).submit();
    }
}

// Auto-dismiss flash messages
document.addEventListener('DOMContentLoaded', () => {
    const flash = document.getElementById('flashMessage');
    if (flash) {
        setTimeout(() => {
            flash.style.opacity = '0';
            flash.style.transition = 'opacity 0.5s';
            setTimeout(() => flash.remove(), 500);
        }, 4000);
    }

    // Role selector highlighting on register
    const roleOptions = document.querySelectorAll('.role-option input');
    roleOptions.forEach(radio => {
        radio.addEventListener('change', () => {
            document.querySelectorAll('.role-card').forEach(card => card.style.transition = 'all 0.2s');
        });
    });

    // Handle escape key for modals
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
        }
    });
});
