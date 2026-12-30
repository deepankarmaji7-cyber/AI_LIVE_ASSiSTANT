import './style.css'

const app = document.querySelector('#app')

app.innerHTML = `
  <main class="assistant">
    <h1>Live AI Assistant</h1>
    <p>Your real-time development partner</p>

    <div class="status" id="voiceStatus">Ready to connect</div>

    <section class="screen">
      <h2>Your shared screen</h2>
      <p>Share your screen so the assistant can help you.</p>
      <button id="shareScreen">Share my screen</button>
      <video id="screenVideo" autoplay playsinline muted></video>
    </section>

    <section class="voice">
      <h2>Voice assistant</h2>
      <button id="connectVoice">Connect voice</button>
      <button id="disconnectVoice">Disconnect voice</button>
    </section>
  </main>
`

let screenStream = null

document.querySelector('#shareScreen').addEventListener('click', async () => {
  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: false
    })

    document.querySelector('#screenVideo').srcObject = screenStream
    document.querySelector('#voiceStatus').textContent = 'Screen sharing active'

    screenStream.getVideoTracks()[0].addEventListener('ended', () => {
      document.querySelector('#screenVideo').srcObject = null
      document.querySelector('#voiceStatus').textContent = 'Screen sharing stopped'
    })
  } catch (error) {
    document.querySelector('#voiceStatus').textContent =
      'Screen sharing: ' + error.message
  }
})

document.querySelector('#connectVoice').addEventListener('click', async () => {
  const status = document.querySelector('#voiceStatus')
  const button = document.querySelector('#connectVoice')

  button.disabled = true
  status.textContent = 'Connecting to backend...'

  try {
    const response = await fetch('http://localhost:3002/token')
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Backend token request failed')
    }

    const ephemeralKey =
      data.value || data.client_secret?.value || data.client_secret

    if (!ephemeralKey) {
      throw new Error('Backend did not return a temporary voice token')
    }

    status.textContent =
      'Backend connected. Next, establishing live voice...'

    console.log('Temporary voice token received successfully.')
  } catch (error) {
    status.textContent = 'Voice connection error: ' + error.message
  } finally {
    button.disabled = false
  }
})

document.querySelector('#disconnectVoice').addEventListener('click', () => {
  document.querySelector('#voiceStatus').textContent = 'Disconnected'
})