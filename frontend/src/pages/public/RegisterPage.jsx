import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageContainer from '../../components/PageContainer'
import Input from '../../components/Input'
import Button from '../../components/Button'
import { useAuth } from '../../context/AuthContext'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('student')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRegister = async (e) => {
    e.preventDefault()
    if (!name || !email || !password) {
      setError('All fields are required.')
      return
    }
    setError('')
    setLoading(true)

    const result = await register(name, email, password, role)
    if (result.success) {
      navigate('/login')
    } else {
      setError(result.error)
      setLoading(false)
    }
  }

  return (
    <PageContainer size="small" className="py-14 sm:py-18">
      <div className="card-panel shadow-md border-neutral-border/90 space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-600 to-accent-600 flex items-center justify-center text-white mx-auto mb-3 shadow-sm">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <circle cx="5" cy="6" r="2" />
              <circle cx="19" cy="6" r="2" />
              <circle cx="5" cy="18" r="2" />
              <circle cx="19" cy="18" r="2" />
              <path d="M9.8 10.2L6.6 7.4M14.2 10.2l3.2-2.8M9.8 13.8l-3.2 2.8M14.2 13.8l3.2 2.8" />
            </svg>
          </div>
          <h2 className="text-h2">Create an account</h2>
          <p className="text-body text-xs">Start monitoring classroom attention metrics</p>
        </div>

        <form className="space-y-4" onSubmit={handleRegister}>
          {error && (
            <div className="p-3 bg-danger-50 border border-danger-200 text-danger-700 text-xs rounded-lg font-medium">
              {error}
            </div>
          )}

          <Input
            label="Full Name"
            id="name"
            placeholder="Jane Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={loading}
          />

          <Input
            label="University Email"
            id="email"
            type="email"
            placeholder="j.doe@university.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />

          <Input
            label="Password"
            id="password"
            type="password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
          />

          {/* Role selection radio grid */}
          <div>
            <span className="block text-xs font-semibold text-brand-navy-light mb-2">
              Registration Role
            </span>
            <div className="grid grid-cols-2 gap-3">
              <label className={`border rounded-lg p-3 text-center transition-all ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${
                role === 'student'
                  ? 'border-primary-600 bg-primary-50/70 text-primary-700 font-semibold ring-2 ring-primary-500/15'
                  : 'border-neutral-border hover:bg-neutral-light'
              }`}>
                <input
                  type="radio"
                  name="role"
                  value="student"
                  className="sr-only"
                  checked={role === 'student'}
                  onChange={() => setRole('student')}
                  disabled={loading}
                />
                <span className="text-xs block font-semibold">Student</span>
                <span className="text-[10px] text-text-muted block mt-0.5">Join live sessions</span>
              </label>

              <label className={`border rounded-lg p-3 text-center transition-all ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${
                role === 'teacher'
                  ? 'border-accent-600 bg-accent-50/70 text-accent-700 font-semibold ring-2 ring-accent-500/15'
                  : 'border-neutral-border hover:bg-neutral-light'
              }`}>
                <input
                  type="radio"
                  name="role"
                  value="teacher"
                  className="sr-only"
                  checked={role === 'teacher'}
                  onChange={() => setRole('teacher')}
                  disabled={loading}
                />
                <span className="text-xs block font-semibold">Teacher</span>
                <span className="text-[10px] text-text-muted block mt-0.5">Host &amp; view analytics</span>
              </label>
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" className="w-full" loading={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Button>
          </div>
        </form>

        <div className="border-t border-neutral-border pt-4 text-center text-xs text-text-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-primary-600 font-semibold hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}
