let voicePeer = null
let microphoneStream = null
const voiceAudio = new Audio()
voiceAudio.autoplay = true
voiceAudio.playsInline = true

document.querySelector('#connectVoice').addEventListener('click', async () => {
  const connectButton = document.querySelector('#connectVoice')

  // Disconnect if already connected
  if (voicePeer) {
    voicePeer.close()
    voicePeer = null

    if (microphoneStream) {
      microphoneStream.getTracks().forEach(track => track.stop())
      microphoneStream = null
    }

    voiceAudio.srcObject = null
    connectButton.textContent = 'Connect voice'
    voiceStatus.textContent = 'Voice disconnected.'
    return
  }

  try {
    connectButton.disabled = true
    voiceStatus.textContent = 'Connecting to your assistant...'

    // Get a temporary client secret from your backend
    const tokenResponse = await fetch('http://localhost:3002/token')

    if (!tokenResponse.ok) {
      throw new Error('Backend token request failed.')
    }

    const tokenData = await tokenResponse.json()

    if (!tokenData.value) {
      throw new Error('No temporary voice credential received.')
    }

    // Ask permission to use your microphone
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    })

    // Create the WebRTC connection
    voicePeer = new RTCPeerConnection()

    voicePeer.ontrack = event => {
      voiceAudio.srcObject = event.streams[0]
      voiceAudio.play().catch(() => {
        voiceStatus.textContent =
          'Connected. Allow audio playback if prompted.'
      })
    }

    microphoneStream.getTracks().forEach(track => {
      voicePeer.addTrack(track, microphoneStream)
    })

    const events = voicePeer.createDataChannel('oai-events')

    events.onopen = () => {
      voiceStatus.textContent =
        'Connected! Speak to your AI assistant.'
      connectButton.textContent = 'Disconnect voice'
    }

    events.onmessage = event => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'error') {
          console.error('Realtime API error:', data)
          voiceStatus.textContent =
            'Voice API error. Check the browser console.'
        }
      } catch (error) {
        console.error('Could not read voice event:', error)
      }
    }

    voicePeer.onconnectionstatechange = () => {
      if (
        voicePeer &&
        ['failed', 'disconnected', 'closed'].includes(
          voicePeer.connectionState
        )
      ) {
        voiceStatus.textContent = 'Voice connection ended.'
      }
    }

    // Exchange WebRTC session details with OpenAI
    const offer = await voicePeer.createOffer()
    await voicePeer.setLocalDescription(offer)

    const answerResponse = await fetch(
      'https://api.openai.com/v1/realtime/calls',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.value}`,
          'Content-Type': 'application/sdp'
        },
        body: offer.sdp
      }
    )

    if (!answerResponse.ok) {
      throw new Error('OpenAI could not establish the voice session.')
    }

    const answerSdp = await answerResponse.text()

    await voicePeer.setRemoteDescription({
      type: 'answer',
      sdp: answerSdp
    })
  } catch (error) {
    console.error('Voice connection error:', error)

    if (voicePeer) {
      voicePeer.close()
      voicePeer = null
    }

    if (microphoneStream) {
      microphoneStream.getTracks().forEach(track => track.stop())
      microphoneStream = null
    }

    voiceAudio.srcObject = null
    voiceStatus.textContent = error.message
    connectButton.textContent = 'Connect voice'
  } finally {
    connectButton.disabled = false
  }
})