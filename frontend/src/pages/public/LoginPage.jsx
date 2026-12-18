import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageContainer from '../../components/PageContainer'
import Input from '../../components/Input'
import Button from '../../components/Button'
import { useAuth } from '../../context/AuthContext'

export default function LoginPage() {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    if (!email || !password) {
      setError('Please fill in both email and password.')
      return
    }
    setError('')
    setLoading(true)
    
    const result = await login(email, password)
    if (result.success) {
      if (result.role === 'teacher') {
        navigate('/teacher')
      } else {
        navigate('/student')
      }
    } else {
      setError(result.error)
      setLoading(false)
    }
  }

  return (
    <PageContainer size="small" className="py-16 sm:py-20">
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
          <h2 className="text-h2">Sign in to MindMap</h2>
          <p className="text-body text-xs">Access your classroom engagement dashboard</p>
        </div>

        <form className="space-y-4" onSubmit={handleLogin}>
          {error && (
            <div className="p-3 bg-danger-50 border border-danger-200 text-danger-700 text-xs rounded-lg font-medium">
              {error}
            </div>
          )}

          <Input
            label="Email Address"
            id="email"
            type="email"
            placeholder="name@university.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />

          <Input
            label="Password"
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
          />

          <div className="pt-2">
            <Button type="submit" variant="primary" className="w-full" loading={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </Button>
          </div>
        </form>

        <div className="border-t border-neutral-border pt-4 text-center text-xs text-text-muted">
          New to MindMap?{' '}
          <Link to="/register" className="text-primary-600 font-semibold hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </PageContainer>
  )
}
