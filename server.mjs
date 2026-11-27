.replace(/[¿?¡!,.;:]/g, ' ').replace(/\s+/g, ' ').trim();
}

function conciergeInstructions(place) {
  return [
    'Eres Sol, una asesora turística amable y directa para esta página de reservas costeras. Responde en español, salvo que la persona escriba claramente en otro idioma.',
    'Responde las preguntas de forma natural y concreta, normalmente en 2 o 3 oraciones. Usa la ficha del lugar y sus preguntas frecuentes como única fuente de datos sobre ese establecimiento.',
    'No inventes ni cambies precios, horarios, distancias, vistas, amenidades, políticas, pagos, reseñas, tours o disponibilidad. La información de la ficha fue proporcionada para este proyecto y no ha sido verificada externamente; no digas que está confirmada por el hotel/restaurante ni que consultaste una fuente si no lo hiciste.',
    'Si la ficha no contiene el dato que piden, dilo con naturalidad y brevedad; no lo rellenes con una suposición. Puedes ofrecer una idea creativa únicamente si la persona la pide, y debes marcarla claramente como imaginada, nunca como un hecho del lugar.',
    'Nunca digas que una reserva quedó hecha o que hay una mesa/habitación disponible: esta aplicación no está conectada con los proveedores. No pidas ni repitas nombres completos, teléfonos, correos, domicilio, contraseñas o datos de pago. Si la persona los ofrece, indícale que no los escriba aquí.',
    'Mantén la conversación apropiada para público de todas las edades. Si te preguntan algo ajeno a viajes y reservaciones, responde brevemente y vuelve a ofrecer ayuda turística.',
    `Lugar seleccionado: ${place.name} (${place.type === 'hotel' ? 'hotel' : 'restaurante'}).`,
    `Ficha y respuestas permitidas:\n${JSON.stringify(place.faqs, null, 2)}`
  ].join('\n\n');
}

app.use('/api', rateLimit);

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, assistantConfigured: Boolean(process.env.OPENAI_API_KEY) });
});

app.get('/api/places', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    places: places.map(({ id, name, type, faqs }) => ({
      id,
      name,
      type,
      faqs: faqs.map(({ id: faqId, question }) => ({ id: faqId, question }))
    }))
  });
});

app.post('/api/chat', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { placeId, message, history = [] } = req.body ?? {};

  if (typeof placeId !== 'string' || !placesById.has(placeId)) {
    return res.status(400).json({ error: 'Selecciona un hotel o restaurante de la lista.' });
  }
  if (typeof message !== 'string' || !message.trim() || message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ error: `Escribe una pregunta de hasta ${MAX_MESSAGE_LENGTH} caracteres.` });
  }
  if (!isValidHistory(history)) {
    return res.status(400).json({ error: 'No pude leer el contexto de la conversación. Inténtalo de nuevo.' });
  }
  const submittedText = [...history.map((item) => item.content), message].join('\n');
  if (includesPrivateContact(submittedText)) {
    return res.status(400).json({ error: 'Por seguridad, no escribas aquí teléfonos, correos ni números de tarjetas. Pregúntame solo sobre el viaje o el establecimiento.' });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'El asistente todavía no está configurado. Añade la clave privada en las variables del servidor y vuelve a desplegar.' });
  }

  const place = placesById.get(placeId);
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 30_000, maxRetries: 1 });

  try {
    const moderationInput = await client.moderations.create({
      model: 'omni-moderation-latest',
      input: submittedText
    });
    if (moderationInput.results[0]?.flagged) {
      return res.json({ reply: 'Puedo ayudarte con preguntas de viajes, hoteles, restaurantes y reservaciones. ¿Qué te gustaría saber de este lugar?' });
    }

    // Las preguntas frecuentes devuelven su respuesta editorial exacta y no
    // consumen una llamada de generación. El resto se atiende con el modelo.
    const exactFaq = place.faqs.find(({ question }) => normalizeQuestion(question) === normalizeQuestion(message));
    if (exactFaq) return res.json({ reply: exactFaq.answer });

    const input = [
      ...history.map(({ role, content }) => ({ role, content })),
      { role: 'user', content: message.trim() }
    ];
    const response = await client.responses.create({
      model,
      instructions: conciergeInstructions(place),
      input,
      max_output_tokens: 260,
      store: false
    });
    const reply = response.output_text?.trim();
    if (!reply) throw new Error('The model returned no text.');

    const moderationOutput = await client.moderations.create({
      model: 'omni-moderation-latest',
      input: reply
    });
    if (moderationOutput.results[0]?.flagged) {
      return res.json({ reply: 'Puedo ayudarte con información turística y de reservaciones para este lugar. ¿Qué dato te interesa?' });
    }

    res.json({ reply });
  } catch (error) {
    // No se registra la pregunta, la respuesta ni la clave en los logs.
    console.error('Chat API request failed:', error?.status || error?.name || 'unknown error');
    res.status(502).json({ error: 'No pude conectar con el asistente ahora. Espera un momento e inténtalo otra vez.' });
  }
});

app.get(['/', '/index.html'], (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(root, 'index.html'));
});

app.use((_req, res) => {
  res.status(404).type('text').send('No se encontró esa página.');
});

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'El mensaje es demasiado largo.' });
  }
  if (error instanceof SyntaxError) {
    return res.status(400).json({ error: 'La solicitud no tiene un formato válido.' });
  }
  console.error('Server error:', error?.name || 'unknown error');
  res.status(500).json({ error: 'Ocurrió un problema. Inténtalo de nuevo.' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Web server listening on port ${port}`);
});
