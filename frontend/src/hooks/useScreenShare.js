import { useState, useEffect, useRef, useCallback } from 'react'
import { getIceServers } from '../features/webrtc/webrtcConfig'

/**
 * Hook for teacher screen sharing and student remote screen viewing via WebRTC.
 * Supports native getDisplayMedia, track.onended browser stops, peer connection management,
 * and automated signaling relay.
 */
export function useScreenShare({
  sessionId,
  currentUser,
  isWsConnected,
  lastMessage,
  sendSignal,
  sendScreenshareStarted,
  sendScreenshareStopped,
  isTeacher = false,
  viewerIds = []
}) {
  const [isSharing, setIsSharing] = useState(false)
  const [isTeacherSharing, setIsTeacherSharing] = useState(false)
  const [teacherSharingName, setTeacherSharingName] = useState('')
  const [screenStream, setScreenStream] = useState(null)
  const [sharingError, setSharingError] = useState('')

  const screenStreamRef = useRef(null)
  const peerConnectionsRef = useRef(new Map()) // peer_id -> RTCPeerConnection
  const pendingCandidatesRef = useRef(new Map()) // peer_id -> candidate array
  const teacherIdRef = useRef(null) // student tracking instructor id
  const viewerIdsRef = useRef(viewerIds)

  useEffect(() => {
    viewerIdsRef.current = viewerIds
  }, [viewerIds])

  // Stop sharing screen (Teacher)
  const stopScreenShare = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch (_) {}
      })
      screenStreamRef.current = null
    }

    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.close()
      } catch {}
    })
    peerConnectionsRef.current.clear()
    pendingCandidatesRef.current.clear()

    setIsSharing(false)
    setScreenStream(null)
    setSharingError('')

    if (isTeacher && sendScreenshareStopped) {
      sendScreenshareStopped()
    }
  }, [isTeacher, sendScreenshareStopped])

  // Teacher initiates WebRTC connection with a student viewer (idempotent)
  const connectWithViewer = useCallback(async (studentId) => {
    if (!isTeacher || !screenStreamRef.current || typeof RTCPeerConnection === 'undefined' || !studentId) return

    const existingPc = peerConnectionsRef.current.get(studentId)
    if (existingPc) {
      const connState = existingPc.connectionState
      const sigState = existingPc.signalingState
      // Idempotency: If connection is already established, or in-flight with an active local offer, do not duplicate!
      if (connState === 'connected' || (connState === 'connecting' && sigState === 'have-local-offer')) {
        return
      }
      try {
        existingPc.close()
      } catch {}
      peerConnectionsRef.current.delete(studentId)
      pendingCandidatesRef.current.delete(studentId)
    }

    const pc = new RTCPeerConnection({ iceServers: getIceServers() })
    peerConnectionsRef.current.set(studentId, pc)

    // Add screen track
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => {
        try {
          pc.addTrack(track, screenStreamRef.current)
        } catch (err) {
          console.warn(`Track add error for student ${studentId}:`, err)
        }
      })
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        peerConnectionsRef.current.delete(studentId)
        pendingCandidatesRef.current.delete(studentId)
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && sendSignal) {
        sendSignal(studentId, {
          type: 'candidate',
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          media: 'screen'
        })
      }
    }

    try {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      if (sendSignal) {
        sendSignal(studentId, {
          type: 'offer',
          sdp: offer.sdp,
          media: 'screen'
        })
      }
    } catch (err) {
      console.error(`Error offering screen share to student ${studentId}:`, err)
      try {
        pc.close()
      } catch {}
      peerConnectionsRef.current.delete(studentId)
      pendingCandidatesRef.current.delete(studentId)
    }
  }, [isTeacher, sendSignal])

  // Start sharing screen (Teacher only) - Teacher-first: never waits for students
  const startScreenShare = useCallback(async () => {
    if (!isTeacher) {
      setSharingError('Only teachers are permitted to share screen in this classroom.')
      return
    }

    if (!isWsConnected) {
      setSharingError('Cannot start screen share: Classroom is offline.')
      return
    }

    setSharingError('')

    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('Your browser does not support display media screen sharing.')
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false
      })

      screenStreamRef.current = stream
      setScreenStream(stream)
      setIsSharing(true)

      // Listen for browser's native "Stop Sharing" floating button
      const videoTrack = stream.getVideoTracks()[0]
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare()
        }
      }

      // Notify classroom peers that screen sharing has started
      if (sendScreenshareStarted) {
        sendScreenshareStarted()
      }

      // Immediately initiate connections to all known active students in the classroom
      const knownIds = viewerIdsRef.current || []
      knownIds.forEach((studentId) => {
        if (studentId && studentId !== currentUser?.id) {
          connectWithViewer(studentId)
        }
      })
    } catch (err) {
      console.warn('Screen share initiation cancelled or failed:', err)
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setSharingError('Screen sharing permission was cancelled or denied.')
      } else {
        setSharingError(err.message || 'Unable to share screen.')
      }
      setIsSharing(false)
      setScreenStream(null)
    }
  }, [isTeacher, isWsConnected, sendScreenshareStarted, stopScreenShare, currentUser?.id, connectWithViewer])

  // Student receives WebRTC screen connection
  const handleRemoteOffer = useCallback(async (teacherId, sdp) => {
    if (typeof RTCPeerConnection === 'undefined' || !teacherId || !sdp) return

    teacherIdRef.current = teacherId

    let pc = peerConnectionsRef.current.get(teacherId)
    if (pc) {
      try {
        pc.close()
      } catch {}
      peerConnectionsRef.current.delete(teacherId)
    }

    pc = new RTCPeerConnection({ iceServers: getIceServers() })
    peerConnectionsRef.current.set(teacherId, pc)
    setSharingError('')

    pc.ontrack = (event) => {
      const stream = (event.streams && event.streams[0]) || (event.track ? new MediaStream([event.track]) : null)
      if (stream) {
        setScreenStream(stream)
        setIsTeacherSharing(true)
        setSharingError('')
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        setScreenStream(null)
        setSharingError('Screen sharing connection failed. Checking network route...')
        peerConnectionsRef.current.delete(teacherId)
        pendingCandidatesRef.current.delete(teacherId)
      } else if (pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
        setScreenStream(null)
        peerConnectionsRef.current.delete(teacherId)
        pendingCandidatesRef.current.delete(teacherId)
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && sendSignal) {
        sendSignal(teacherId, {
          type: 'candidate',
          candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
          media: 'screen'
        })
      }
    }

    try {
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp }))
      // Flush queued candidates
      const queued = pendingCandidatesRef.current.get(teacherId) || []
      for (const cand of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(cand))
        } catch (err) {
          console.warn('Flushing ICE candidate error:', err)
        }
      }
      pendingCandidatesRef.current.delete(teacherId)

      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      if (sendSignal) {
        sendSignal(teacherId, {
          type: 'answer',
          sdp: answer.sdp,
          media: 'screen'
        })
      }
    } catch (err) {
      console.error('Error answering teacher screen share:', err)
      setSharingError('Failed to negotiate screen video stream.')
      try {
        pc.close()
      } catch {}
      peerConnectionsRef.current.delete(teacherId)
    }
  }, [sendSignal])

  // Process incoming messages
  useEffect(() => {
    if (!lastMessage) return

    const { type, data, sender_id, signal, peers } = lastMessage

    // 1. Teacher started screen share -> Student prepares and signals ready to view
    if (type === 'screenshare_started' && data) {
      if (!isTeacher) {
        setIsTeacherSharing(true)
        setTeacherSharingName(data.teacher_name || 'Teacher')
        if (data.teacher_id) {
          teacherIdRef.current = data.teacher_id
          if (sendSignal) {
            sendSignal(data.teacher_id, {
              type: 'viewer_ready',
              media: 'screen'
            })
          }
        }
      }
    }

    // 2. Peer discovery list: student identifies teacher and signals readiness
    if (type === 'peer_list' && peers && !isTeacher) {
      const teacherPeer = peers.find((p) => p.role === 'teacher')
      if (teacherPeer?.user_id) {
        teacherIdRef.current = teacherPeer.user_id
        if (sendSignal) {
          sendSignal(teacherPeer.user_id, {
            type: 'viewer_ready',
            media: 'screen'
          })
        }
      }
    }

    // 3. Teacher stopped screen share
    if (type === 'screenshare_stopped') {
      setIsTeacherSharing(false)
      setTeacherSharingName('')
      if (!isTeacher) {
        setScreenStream(null)
        setSharingError('')
        peerConnectionsRef.current.forEach((pc) => {
          try {
            pc.close()
          } catch {}
        })
        peerConnectionsRef.current.clear()
        pendingCandidatesRef.current.clear()
      }
    }

    // 4. WebRTC signaling relay for screen share
    if (type === 'webrtc_signal' && signal && signal.media === 'screen') {
      const peerId = sender_id
      if (!peerId) return

      if (signal.type === 'offer' && !isTeacher) {
        handleRemoteOffer(peerId, signal.sdp)
      } else if (signal.type === 'answer' && isTeacher) {
        const pc = peerConnectionsRef.current.get(peerId)
        if (pc) {
          pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })).then(() => {
            const queued = pendingCandidatesRef.current.get(peerId) || []
            queued.forEach((c) => {
              try {
                pc.addIceCandidate(new RTCIceCandidate(c))
              } catch (_) {}
            })
            pendingCandidatesRef.current.delete(peerId)
          }).catch((err) => {
            console.warn(`Error setting answer for peer ${peerId}:`, err)
          })
        }
      } else if (signal.type === 'candidate' && signal.candidate) {
        const pc = peerConnectionsRef.current.get(peerId)
        if (pc && pc.remoteDescription) {
          pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch((err) => {
            console.warn(`Error adding ICE candidate for peer ${peerId}:`, err)
          })
        } else {
          const list = pendingCandidatesRef.current.get(peerId) || []
          list.push(signal.candidate)
          pendingCandidatesRef.current.set(peerId, list)
        }
      }
    }

    // 5. Session termination cleanup
    if (type === 'session_ended') {
      stopScreenShare()
      setIsTeacherSharing(false)
      setScreenStream(null)
      setSharingError('')
    }
  }, [lastMessage, isTeacher, stopScreenShare, handleRemoteOffer, sendSignal])

  // Teacher: Automatically connect to students as they appear or signal presence
  useEffect(() => {
    if (isTeacher && isSharing && screenStreamRef.current) {
      if (lastMessage?.type === 'webrtc_signal' && lastMessage.signal?.type === 'viewer_ready') {
        connectWithViewer(lastMessage.sender_id)
      } else if (lastMessage?.type === 'student_behaviour_telemetry' && lastMessage.data?.user_id) {
        const studentId = lastMessage.data.user_id
        if (studentId !== currentUser?.id && !peerConnectionsRef.current.has(studentId)) {
          connectWithViewer(studentId)
        }
      }
    }
  }, [isTeacher, isSharing, lastMessage, connectWithViewer, currentUser?.id])

  // Teacher: Watch viewerIds to connect with newly joined students
  useEffect(() => {
    if (isTeacher && isSharing && screenStreamRef.current && viewerIds.length > 0) {
      viewerIds.forEach((studentId) => {
        if (studentId && studentId !== currentUser?.id && !peerConnectionsRef.current.has(studentId)) {
          connectWithViewer(studentId)
        }
      })
    }
  }, [isTeacher, isSharing, viewerIds, connectWithViewer, currentUser?.id])

  // Teacher Heartbeat: Periodically broadcast screenshare_started (every 5s) so late joiners immediately detect screen share
  useEffect(() => {
    if (!isTeacher || !isSharing) return
    const heartbeat = setInterval(() => {
      if (isSharing && screenStreamRef.current && sendScreenshareStarted) {
        sendScreenshareStarted()
      }
    }, 5000)
    return () => clearInterval(heartbeat)
  }, [isTeacher, isSharing, sendScreenshareStarted])

  // Student Connection Timeout: Avoid infinite spinning loading state if signaling fails
  useEffect(() => {
    if (isTeacher) return

    let timeoutTimer = null
    if (isTeacherSharing && !screenStream) {
      timeoutTimer = setTimeout(() => {
        if (!screenStreamRef.current) {
          setSharingError('Connecting to screen broadcast is taking longer than expected. Retrying...')
          // Nudge teacher to renegotiate connection
          if (teacherIdRef.current && sendSignal) {
            sendSignal(teacherIdRef.current, {
              type: 'viewer_ready',
              media: 'screen'
            })
          }
        }
      }, 12000)
    }

    return () => {
      if (timeoutTimer) clearTimeout(timeoutTimer)
    }
  }, [isTeacher, isTeacherSharing, screenStream, sendSignal])

  // Teardown when component unmounts
  useEffect(() => {
    return () => {
      stopScreenShare()
    }
  }, [stopScreenShare])

  return {
    isSharing,
    isTeacherSharing,
    teacherSharingName,
    screenStream,
    sharingError,
    startScreenShare,
    stopScreenShare,
    connectWithViewer
  }
}
