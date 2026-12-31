# Karaoke de Nochevieja

- `/tv/`: pantalla de la tele, con el QR, la ruleta y el vídeo.
- `/`: página de los invitados para pedir canción.
- `/mando/#clave`: mando para girar, saltar y quitar. La clave no está en el repositorio.

La tele guarda la cola y las fotos, y habla con los móviles por dos servidores MQTT públicos. Todo va cifrado con una clave que crea la tele y que viaja en el QR: quien tenga el QR puede entrar. Nada de los invitados se guarda en este repositorio.
