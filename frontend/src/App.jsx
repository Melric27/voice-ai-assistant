
import { useState, useRef, useEffect } from "react";

function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [audioBlob, setAudioBlob] = useState(null);
  const [transcription, setTranscription] = useState("");
  const [assistantResponse, setAssistantResponse] = useState("");
  const [responseAudio, setResponseAudio] = useState(null);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      const mediaRecorder = new MediaRecorder(stream);

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, {
          type: mediaRecorder.mimeType,
        });

        setAudioBlob(blob);

        stream.getTracks().forEach((track) => track.stop());

        await sendAudioToBackend(blob);
      };

      mediaRecorder.start();
      setIsRecording(true);

    } catch (error) {
      console.error("Microphone error:", error);
      alert("Could not access microphone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendAudioToBackend = async (blob) => {
    setIsLoading(true);
    setTranscription("");
    setAssistantResponse("");
    setResponseAudio(null);

    try {
      const formData = new FormData();

      // Attach recorded audio
      formData.append("audio", blob, "recording.webm");

      // Send audio to FastAPI
      const response = await fetch("http://localhost:8000/api/voice/", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Something went wrong.");
      }

      // Read response headers
      const transcriptionText = decodeURIComponent(
        response.headers.get("X-Transcription") || ""
      );

      const assistantText = decodeURIComponent(
        response.headers.get("X-Assistant-Response") || ""
      );

      setTranscription(transcriptionText);
      setAssistantResponse(assistantText);

      // Get generated WAV audio
      const audioData = await response.blob();

      const audioUrl = URL.createObjectURL(audioData);

      setResponseAudio(audioUrl);

      // Automatically play assistant response
     

    } catch (error) {
      console.error("Backend error:", error);
      alert(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Clean up generated audio URLs
  useEffect(() => {
    return () => {
      if (responseAudio) {
        URL.revokeObjectURL(responseAudio);
      }
    };
  }, [responseAudio]);

  return (
    <div style={{ padding: "40px", textAlign: "center" }}>
      <h1>AI Voice Assistant</h1>

      <p>
        {isRecording
          ? "Listening... Speak now!"
          : isLoading
          ? "Thinking... Processing your request."
          : "Click below and start speaking."}
      </p>

      <button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isLoading}
      >
        {isRecording ? "Stop Recording" : "Start Recording"}
      </button>

      {audioBlob && (
        <div>
          <h3>Your Recording</h3>
          <audio
            controls
            src={URL.createObjectURL(audioBlob)}
          />
        </div>
      )}

      {transcription && (
        <div>
          <h3>You said:</h3>
          <p>{transcription}</p>
        </div>
      )}

      {assistantResponse && (
        <div>
          <h3>AI Assistant:</h3>
          <p>{assistantResponse}</p>
        </div>
      )}

      {responseAudio && (
  <div>
    <h3>Assistant Voice</h3>

    <audio
      controls
      autoPlay
      src={responseAudio}
      style={{ width: "100%" }}
    />
  </div>
)}
    </div>
  );
}

export default App;
