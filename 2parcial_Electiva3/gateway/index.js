const express = require('express');
const axios = require('axios');
const app = express();

app.use(express.json());

app.get('/users', async (req,res)=>{
  const r = await axios.get('http://localhost:3002/users');
  res.json(r.data);
});

// Nuevo endpoint de asistente IA
app.post('/assistant', async (req, res) => {
  const message = req.body.message || '';

  let response = 'Soy el asistente IA del sistema.';

  if (message.toLowerCase().includes('pedido')) {
    response = 'Puedes consultar pedidos desde el microservicio Order.';
  } else if (message.toLowerCase().includes('pago')) {
    response = 'El servicio Payment procesa pagos y facturas.';
  } else if (message.toLowerCase().includes('usuario')) {
    response = 'El servicio User administra la información de usuarios.';
  }

  res.json({
    question: message,
    assistant: response
  });
});

app.listen(3000, ()=>console.log("Gateway running with AI Assistant"));
