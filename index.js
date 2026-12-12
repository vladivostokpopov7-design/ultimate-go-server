const express = require('express');
const http = require('http');
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Хранилище комнат
const rooms = {};

io.on('connection', (socket) => {
    console.log('Игрок подключился:', socket.id);

    // 1. СОЗДАНИЕ КОМНАТЫ
    socket.on('createRoom', (data) => {
        // Генерируем уникальный 6-значный код
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        
        rooms[code] = {
            host: socket.id,
            players: {
                [socket.id]: data.name
            }
        };

        socket.join(code);
        socket.roomCode = code; // Запоминаем, в какой комнате сидит игрок

        // Отправляем код обратно хосту
        socket.emit('roomCreated', code);
        console.log(`Комната создана: ${code} (Хост: ${data.name})`);
    });

    // 2. ПОДКЛЮЧЕНИЕ К КОМНАТЕ
    socket.on('joinRoom', (code, data) => {
        const room = rooms[code];

        // Если комната существует и там меньше 2 человек
        if (room && Object.keys(room.players).length < 2) {
            socket.join(code);
            socket.roomCode = code;
            room.players[socket.id] = data.name;

            // Гостю подтверждаем вход
            socket.emit('roomJoined', code);
            
            // Хосту сообщаем, что зашел новый игрок
            socket.to(code).emit('newPlayer', { name: data.name, id: socket.id });
            
            console.log(`Игрок ${data.name} зашел в комнату ${code}`);
        } else {
            // Если код неверный или комната полная
            socket.emit('roomError', 'Комната не найдена или уже заполнена!');
        }
    });

    // 3. СИНХРОНИЗАЦИЯ ДВИЖЕНИЯ
    socket.on('updatePosition', (pos) => {
        if (socket.roomCode) {
            socket.to(socket.roomCode).emit('playerMoved', pos);
        }
    });

    // 4. ПЕРЕДАЧА ИГРОВЫХ ДЕЙСТВИЙ (смена фаз, роли, удары)
    socket.on('gameAction', (action) => {
        if (socket.roomCode) {
            socket.to(socket.roomCode).emit('gameAction', action);
        }
    });

    // 5. ЧАТ
    socket.on('chatMessage', (msg) => {
        if (socket.roomCode) {
            socket.to(socket.roomCode).emit('chatMessage', msg);
        }
    });

    // 6. ВЫХОД ИЗ ИГРЫ
    socket.on('disconnect', () => {
        const code = socket.roomCode;
        if (code && rooms[code]) {
            delete rooms[code].players[socket.id];
            
            // Если хост вышел, комната удаляется
            if (rooms[code].host === socket.id) {
                delete rooms[code];
                socket.to(code).emit('playerDisconnected', socket.id);
            } else {
                // Если вышел гость, хост остается ждать
                socket.to(code).emit('playerDisconnected', socket.id);
            }
        }
    });
});

server.listen(3000, () => {
    console.log('Сервер запущен на порту 3000');
});
