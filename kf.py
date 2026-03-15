import asyncio
import websockets
import json

clients = {}  # {id: {"ws": websocket, "x":..., "y":..., "z":..., "name":...}}

async def handler(ws, path):
    ws.id = id(ws)
    clients[ws.id] = {"ws": ws, "x":0, "y":10, "z":0, "name":"Player"}

    try:
        async for message in ws:
            data = json.loads(message)
            if data["type"] == "join":
                clients[ws.id]["name"] = data.get("name","Player")
            elif data["type"] == "position":
                clients[ws.id]["x"] = data["x"]
                clients[ws.id]["y"] = data["y"]
                clients[ws.id]["z"] = data["z"]

            # Рассылаем всем игрокам список игроков
            players = [{"id":cid,"x":c["x"],"y":c["y"],"z":c["z"],"name":c["name"]} for cid,c in clients.items()]
            for c in clients.values():
                try:
                    await c["ws"].send(json.dumps({"type":"update","players":players}))
                except:
                    pass
    finally:
        del clients[ws.id]  # удаляем при отключении

async def main():
    print("Сервер запущен на ws://0.0.0.0:8765")
    async with websockets.serve(handler,"0.0.0.0",8765):
        await asyncio.Future()  # бесконечно

asyncio.run(main())