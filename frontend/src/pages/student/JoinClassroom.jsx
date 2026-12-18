import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import PageContainer from '../../components/PageContainer'
import Input from '../../components/Input'
import Button from '../../components/Button'
import { API_BASE_URL } from '../../config/api'

export default function JoinClassroom() {
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  const [loading, setLoading] = useState(false)

  const handleJoin = async (e) => {
    e.preventDefault()
    const cleanCode = code.trim().toUpperCase()
    if (!cleanCode) {
      setError('Classroom access code is required.')
      return
    }
    
    setError('')
    setLoading(true)

    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_BASE_URL}/api/classrooms/code/${cleanCode}/active-session`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (res.status === 401) {
        navigate('/login')
        return
      }

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.detail || 'Could not find an active session for this code.')
      }

      const data = await res.json()
      navigate('/student/check', {
        state: {
          classroomId: data.classroom_id,
          classroomName: data.classroom_name,
          joinCode: data.join_code,
          sessionId: data.session_id,
          sessionTitle: data.session_title
        }
      })
    } catch (err) {
      setError(err.message || 'Error connecting to session.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageContainer size="small" className="py-14">
      <div className="card-panel shadow-md border-neutral-border/90 space-y-6">
        <div className="space-y-1">
          <Link to="/student" className="text-xs text-primary-600 font-semibold hover:underline inline-flex items-center gap-1">
            &larr; Back to Dashboard
          </Link>
          <h2 className="text-h2 pt-2">Join Classroom</h2>
          <p className="text-body text-xs">Enter the 6-character code provided by your instructor</p>
        </div>

        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            label="Classroom Access Code"
            id="class-code"
            placeholder="e.g. A7K9P2"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={error}
            maxLength={10}
            className="uppercase font-mono tracking-widest"
            autoFocus
          />

          <div className="pt-1">
            <Button type="submit" variant="primary" className="w-full" loading={loading}>
              {loading ? 'Verifying Code...' : 'Verify Code'}
            </Button>
          </div>
        </form>

        <div className="border-t border-neutral-border pt-4 text-xs text-text-muted space-y-2.5 leading-relaxed">
          <h4 className="font-semibold text-brand-navy">What happens next?</h4>
          <ol className="space-y-1.5 list-decimal list-inside">
            <li>Your code verifies the active session on the classroom network.</li>
            <li>You&apos;ll complete a quick pre-class camera &amp; landmark check.</li>
            <li>All facial metrics are computed locally in your browser before joining.</li>
          </ol>
        </div>
      </div>
    </PageContainer>
  )
}
