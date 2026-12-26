import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

export default function VideoCall({ server, token, appointment, onClose }) {
  const mine = useRef(null);
  const theirs = useRef(null);
  const [status, setStatus] = useState("Starting camera…");

  useEffect(() => {
    let socket, pc, stream, closed = false, waiting = [];

    function newPeer() {
      pc?.close();
      waiting = [];
      pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.ontrack = (e) => { theirs.current.srcObject = e.streams[0]; setStatus("Connected"); };
      pc.onicecandidate = (e) => e.candidate && socket.emit("signal", { candidate: e.candidate });
      pc.onconnectionstatechange = () =>
        pc.connectionState === "failed" && setStatus("Could not connect on this network");
    }
    async function describe(description) {
      await pc.setLocalDescription(description);
      socket.emit("signal", { description: pc.localDescription });
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
        setStatus("Video calls require a supported browser and a secure connection (HTTPS).");
        return;
      }
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (closed) return stream.getTracks().forEach((t) => t.stop());
      mine.current.srcObject = stream;
      socket = io(server);
      newPeer();
      socket.on("connect", () => socket.emit("join", { token, appointment }));
      socket.on("call-error", setStatus);
      socket.on("connect_error", () => setStatus("Unable to reach the video service. Check your connection."));
      socket.on("disconnect", () => {
        if (!closed) setStatus("Video service disconnected. Reconnecting…");
      });
      socket.on("peer-joined", async () => {
        try {
          newPeer();
          await describe(await pc.createOffer());
        } catch {
          setStatus("Could not start the video connection.");
        }
      });
      socket.on("peer-left", () => { theirs.current.srcObject = null; newPeer(); setStatus("The other person left"); });
      socket.on("signal", async ({ description, candidate }) => {
        try {
          if (description) {
            if (description.type === "offer") newPeer();
            await pc.setRemoteDescription(description);
            for (const c of waiting.splice(0)) await pc.addIceCandidate(c);
            if (description.type === "offer") await describe(await pc.createAnswer());
          } else if (candidate && pc.remoteDescription) await pc.addIceCandidate(candidate);
          else if (candidate) waiting.push(candidate);
        } catch {
          setStatus("Could not negotiate the video connection.");
        }
      });
      setStatus("Waiting for the other person…");
    }
    start().catch(() => setStatus("Camera or microphone access failed. Allow access and try again."));

    return () => {
      closed = true;
      socket?.disconnect();
      pc?.close();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [appointment, server, token]);

  return (
    <section className="call" aria-label="Video consultation">
      <div className="call-heading">
        <div><p className="eyebrow">PRIVATE CONSULTATION</p><h2>Video call</h2></div>
        <button type="button" className="call-end" onClick={onClose}>End call</button>
      </div>
      <p role="status" aria-live="polite">{status}</p>
      <div className="video-stage">
        <video ref={theirs} autoPlay playsInline aria-label="Other participant" />
        <video ref={mine} autoPlay playsInline muted className="self" aria-label="Your camera" />
      </div>
      <p className="call-privacy">Your browser will ask for camera and microphone access. Use a private space for your consultation.</p>
    </section>
  );
}
