const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.get('/', (req, res) => { res.send('Сервер Ultimate GO работает!'); });

let rooms = {}; 

io.on('connection', (socket) => {
    socket.on('createRoom', (data) => {
        const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        rooms[roomCode] = { players: { [socket.id]: { id: socket.id, name: data.name, role: "HIDER", x: 0, y: 0, z: 0, rotY: 0, isProp: false } } };
        socket.join(roomCode);
        socket.roomCode = roomCode;
        socket.emit('roomCreated', roomCode);
    });

    socket.on('joinRoom', (roomCode, data) => {
        if (rooms[roomCode]) {
            rooms[roomCode].players[socket.id] = { id: socket.id, name: data.name, role: "SEEKER", x: 0, y: 0, z: 0, rotY: 0, isProp: false };
            socket.join(roomCode);
            socket.roomCode = roomCode;
            socket.emit('roomJoined', roomCode);
            socket.emit('currentPlayers', rooms[roomCode].players);
            socket.to(roomCode).emit('newPlayer', rooms[roomCode].players[socket.id]);
        } else {
            socket.emit('roomError', 'Комната не найдена! Проверьте код.');
        }
    });

    socket.on('updatePosition', (data) => {
        if (socket.roomCode && rooms[socket.roomCode] && rooms[socket.roomCode].players[socket.id]) {
            const p = rooms[socket.roomCode].players[socket.id];
            p.x = data.x; p.y = data.y; p.z = data.z; p.rotY = data.rotY; p.isProp = data.isProp;
            socket.to(socket.roomCode).emit('playerMoved', p);
        }
    });

    socket.on('gameAction', (actionData) => {
        if (socket.roomCode) {
            socket.to(socket.roomCode).emit('gameAction', actionData);
        }
    });

    socket.on('disconnect', () => {
        if (socket.roomCode && rooms[socket.roomCode]) {
            delete rooms[socket.roomCode].players[socket.id];
            socket.to(socket.roomCode).emit('playerDisconnected', socket.id);
            if (Object.keys(rooms[socket.roomCode].players).length === 0) {
                delete rooms[socket.roomCode];
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => { console.log(`Сервер запущен на порту ${PORT}`); });
