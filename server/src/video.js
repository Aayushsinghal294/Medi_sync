import jwt from "jsonwebtoken";
import Appointment from "./models/Appointment.js";

// Passes WebRTC setup messages between the two people in one appointment
export function videoSignalling(io) {
  io.on("connection", (socket) => {
    let room;
    let joining = false;
    socket.on("join", async ({ token, appointment } = {}) => {
      if (joining) return socket.emit("call-error", "Call is still connecting");
      joining = true;
      try {
        const user = jwt.verify(token, process.env.JWT_SECRET);
        const a = await Appointment.findById(appointment);
        const allowed = a?.status === "accepted" && [String(a.patient), String(a.doctor)].includes(user.id);
        if (!allowed) return socket.emit("call-error", "You cannot join this call");

        const nextRoom = `call:${a._id}`;
        if (room === nextRoom) return;
        if (room) leave();
        if ((io.sockets.adapter.rooms.get(nextRoom)?.size || 0) >= 2) {
          return socket.emit("call-error", "Call is already full");
        }
        room = nextRoom;
        socket.join(room);
        socket.to(room).emit("peer-joined");
      } catch {
        socket.emit("call-error", "Please log in again");
      } finally {
        joining = false;
      }
    });
    socket.on("signal", (data) => {
      if (room && data && typeof data === "object" && (data.description || data.candidate)) {
        socket.to(room).emit("signal", data);
      }
    });
    const leave = () => {
      if (!room) return;
      socket.to(room).emit("peer-left");
      socket.leave(room);
      room = undefined;
    };
    socket.on("leave", leave);
    socket.on("disconnecting", leave);
  });
}
