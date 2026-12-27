import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, ArrowRight, ArrowLeft, AlertCircle, Loader2 } from 'lucide-react';
import { API_BASE_URL } from '../config/api';

export default function AdminLoginPage({ onLoginSuccess, onBackToApp, theme }) {
  const isHoneybee = theme !== 'obsidian' && !(typeof document !== 'undefined' && document.body.classList.contains('theme-obsidian'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password: password.trim() })
      });
      const data = await res.json();
      if (data.success && data.admin) {
        onLoginSuccess({ ...data.admin, token: data.token });
      } else {
        setErrorMessage(data.message || 'Invalid Administrator credentials.');
      }
    } catch (err) {
      setErrorMessage('Administrator authentication service unreachable. Please ensure the server is running.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: isHoneybee ? '#fefce8' : '#09090b'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '420px',
        background: isHoneybee ? '#ffffff' : '#18181b',
        border: isHoneybee ? '2px solid #000000' : '1.5px solid #27272a',
        borderRadius: '12px',
        padding: '32px 28px',
        boxShadow: isHoneybee ? '6px 6px 0px #000000' : '0 20px 40px rgba(0,0,0,0.5)'
      }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{
            width: '52px',
            height: '52px',
            borderRadius: '12px',
            background: '#facc15',
            border: '2px solid #000000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
            boxShadow: '3px 3px 0px #000000'
          }}>
            <ShieldCheck size={26} color="#000000" />
          </div>
          <h1 style={{
            fontSize: '1.45rem',
            fontWeight: 900,
            color: isHoneybee ? '#000000' : '#ffffff',
            margin: '0 0 6px 0'
          }}>
            EV Sahayak Admin Console
          </h1>
          <p style={{
            fontSize: '0.84rem',
            color: isHoneybee ? '#52525b' : '#a1a1aa',
            margin: 0
          }}>
            Authorized platform administrators only
          </p>
        </div>

        {errorMessage && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1.5px solid #ef4444',
            color: '#ef4444',
            borderRadius: '8px',
            padding: '10px 12px',
            fontSize: '0.82rem',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px'
          }}>
            <AlertCircle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '0.8rem', color: isHoneybee ? '#18181b' : '#f4f4f5', display: 'block', marginBottom: '4px', fontWeight: 700 }}>
              Admin Email
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} color="#71717a" style={{ position: 'absolute', left: '12px', top: '12px' }} />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-pro"
                style={{
                  paddingLeft: '36px',
                  border: isHoneybee ? '1.5px solid #18181b' : '1.5px solid #3f3f46',
                  borderRadius: '6px',
                  background: isHoneybee ? '#ffffff' : '#09090b',
                  color: isHoneybee ? '#000000' : '#f4f4f5'
                }}
                placeholder="admin@evsahayak.com"
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.8rem', color: isHoneybee ? '#18181b' : '#f4f4f5', display: 'block', marginBottom: '4px', fontWeight: 700 }}>
              Admin Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} color="#71717a" style={{ position: 'absolute', left: '12px', top: '12px' }} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-pro"
                style={{
                  paddingLeft: '36px',
                  border: isHoneybee ? '1.5px solid #18181b' : '1.5px solid #3f3f46',
                  borderRadius: '6px',
                  background: isHoneybee ? '#ffffff' : '#09090b',
                  color: isHoneybee ? '#000000' : '#f4f4f5'
                }}
                placeholder="Enter admin password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-primary"
            style={{ width: '100%', padding: '12px', marginTop: '6px', fontSize: '0.95rem' }}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Verifying Credentials...</span>
              </>
            ) : (
              <>
                <span>Sign In to Admin Console</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {onBackToApp && (
          <button
            type="button"
            onClick={onBackToApp}
            style={{
              marginTop: '18px',
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: isHoneybee ? '#52525b' : '#a1a1aa',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <ArrowLeft size={14} />
            <span>Back to EV Sahayak App</span>
          </button>
        )}
      </div>
    </div>
  );
}
