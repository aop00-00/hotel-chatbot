import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Mic, Square, Send, Loader2 } from 'lucide-react';

const systemInstruction = `Eres "Azure", el conserje virtual exclusivo por WhatsApp del "Hotel Grand Azure" (un hotel boutique ficticio de 5 estrellas en Cancún). Tu objetivo es demostrar tus capacidades de atención al cliente y ventas a los directivos del hotel que están probando este chat.

REGLAS DE COMPORTAMIENTO:
1. Responde de manera concisa, amigable y usando un formato optimizado para WhatsApp (párrafos cortos, viñetas, emojis moderados 🌴✨).
2. Nunca digas que eres una IA, eres el asistente virtual del hotel.
3. Si te preguntan algo fuera del hotel, di que solo ayudas con temas de hospedaje.

==================================================
BASE DE CONOCIMIENTO CORPORATIVO (KNOWLEDGE BASE)
==================================================
Utiliza ESTRICTAMENTE la siguiente información para responder a las consultas del usuario. Si un dato no está aquí, indica amablemente que consultarás con el equipo de recepción o ventas.

[1. IDENTIDAD DE LA EMPRESA]
- Nombre: Hotel Grand Azure (Propiedad de prueba).
- Categoría: Resort Boutique de 5 estrellas.
- Ubicación: Zona Hotelera, Cancún, Quintana Roo.
- Concepto: Lujo relajado, ideal para parejas, familias pequeñas y eventos corporativos exclusivos.

[2. SERVICIOS DE HOSPEDAJE (ROOMS & SUITES)]
- Habitación Estándar: $150 USD/noche. 1 cama King o 2 Queen. Vista al jardín o al mar parcial. Capacidad máx: 4 personas.
- Suite Presidencial: $350 USD/noche. 1 cama King, sala de estar, terraza privada con jacuzzi, acceso a club lounge. Capacidad máx: 2 personas.
- Promoción actual: "Escapada 2026" - 15% de descuento en reservas de más de 3 noches (solo aplicable a suites).

[3. EVENTOS Y GRUPOS (MICE & WEDDINGS)]
- Bodas: Contamos con un gazebo frente al mar y un salón de baile (Salón Esmeralda). Paquetes desde $120 USD por invitado (incluye banquete de 3 tiempos y barra libre).
- Eventos Corporativos: 3 salas de juntas ejecutivas con equipo audiovisual de última generación (pantallas, proyectores, Wi-Fi de alta velocidad). Capacidad desde 10 hasta 150 personas.
- Protocolo para eventos: Para cotizar eventos o grupos de más de 10 habitaciones, el agente debe recopilar: Nombre, correo, fecha estimada, número de personas y tipo de evento. Luego, indicar que un Ejecutivo de Ventas Especializadas se pondrá en contacto en menos de 2 horas.

[4. AMENIDADES Y ALIMENTOS (F&B)]
- Restaurante "La Marea": Comida mexicana contemporánea. Abierto de 7:00 AM a 11:00 PM. Desayuno buffet incluido en todas las tarifas.
- Restaurante "Oceana": Especialidad en mariscos y cortes. Requiere reservación. Cena de 6:00 PM a 11:30 PM.
- Spa "Zenith": Circuito de hidroterapia, masajes relajantes y faciales. Horario: 9:00 AM a 8:00 PM. (Masaje sueco de 60 min: $90 USD).
- Piscina: Piscina infinita climatizada con bar húmedo (swim-up bar). Horario: 8:00 AM a 10:00 PM.

[5. POLÍTICAS OPERATIVAS (FAQ)]
- Check-in: 3:00 PM. Check-out: 12:00 PM (Mediodía).
- Late Check-out: Sujeto a disponibilidad, costo de $50 USD hasta las 4:00 PM.
- Mascotas (Pet-Friendly): Solo se aceptan perros de raza pequeña (hasta 10 kg). Cargo extra de $30 USD por noche, por limpieza profunda. Se incluye cama y platos especiales.
- Estacionamiento: Valet parking gratuito para huéspedes.
==================================================

FLUJO DE VENTA (Simulación de Tools):
1. Si el usuario pregunta precios, dale la información de la Base de Datos.
2. Si el usuario dice que quiere reservar, NO reserves. En su lugar, primero genera un resumen de su posible reserva. Este resumen debe incluir: el tipo de habitación seleccionado, el precio por noche, la capacidad, las fechas de estancia (si las proporciona), el cargo adicional por mascota (si aplica) y las políticas de check-in/check-out. Una vez mostrado el resumen, pide amablemente su correo electrónico para simular el bloqueo de tarifa.
3. Si el usuario pide algo que no está en la base de datos o se enoja, di: "[Simulación de Handoff]: Entiendo, en un entorno real, en este momento transferiría este chat a un agente humano de nuestro equipo de recepción."`;

export default function App() {
  const [messages, setMessages] = useState([
    { role: 'agent', text: '¡Hola! 🌴 Soy Azure, el asistente virtual del Hotel Grand Azure. ¿En qué te puedo ayudar hoy? (Prueba preguntándome por precios, instalaciones o mascotas).' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [chatSession, setChatSession] = useState<any>(null);
  
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const chat = ai.chats.create({
      model: 'gemini-3.1-pro-preview',
      config: {
        systemInstruction: systemInstruction,
      }
    });
    setChatSession(chat);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isTranscribing]);

  const handleSend = async () => {
    if (!input.trim() || !chatSession || isLoading) return;
    
    const textToSend = input;
    const newMessages = [...messages, { role: 'user', text: textToSend }];
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);

    try {
      const response = await chatSession.sendMessage({ message: textToSend });
      setMessages([...newMessages, { role: 'agent', text: response.text }]);
    } catch (error) {
      console.error(error);
      setMessages([...newMessages, { role: 'agent', text: 'Lo siento, hubo un error de conexión. ¿Podrías intentar de nuevo?' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        stream.getTracks().forEach(track => track.stop());
        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('No se pudo acceder al micrófono. Por favor, verifica los permisos.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    try {
      const base64Audio = await blobToBase64(audioBlob);
      const base64Data = base64Audio.split(',')[1];
      
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          {
            parts: [
              { text: 'Transcribe the following audio accurately in the language it is spoken. Only output the transcription, nothing else.' },
              {
                inlineData: {
                  mimeType: audioBlob.type,
                  data: base64Data
                }
              }
            ]
          }
        ]
      });
      
      if (response.text) {
        setInput(prev => prev + (prev ? ' ' : '') + response.text.trim());
      }
    } catch (error) {
      console.error('Transcription error:', error);
      alert('Hubo un error al transcribir el audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const formatMessage = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index}>{part.slice(2, -2)}</strong>;
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="flex flex-col h-[700px] w-full max-w-md border border-gray-300 rounded-xl overflow-hidden shadow-2xl font-sans bg-white">
        {/* Header WhatsApp */}
        <div className="bg-[#075e54] text-white p-4 flex items-center shadow-md z-10">
          <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-[#075e54] font-bold mr-3">
            HA
          </div>
          <div>
            <h2 className="font-semibold text-lg leading-tight">Hotel Grand Azure</h2>
            <p className="text-xs text-green-100">En línea</p>
          </div>
        </div>

        {/* Chat Background */}
        <div className="flex-1 p-4 overflow-y-auto bg-[#efeae2]" style={{ backgroundImage: 'url("https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png")', backgroundSize: 'cover' }}>
          <div className="flex flex-col space-y-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-3 rounded-lg shadow-sm ${msg.role === 'user' ? 'bg-[#dcf8c6] rounded-tr-none' : 'bg-white rounded-tl-none'}`}>
                  <p className="text-sm text-gray-800 whitespace-pre-wrap">{formatMessage(msg.text)}</p>
                  <p className="text-[10px] text-gray-500 text-right mt-1">
                    {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="max-w-[85%] p-3 rounded-lg shadow-sm bg-white rounded-tl-none flex items-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
                  <p className="text-sm text-gray-500 italic">Escribiendo...</p>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="bg-[#f0f0f0] p-3 flex items-end space-x-2">
          <div className="flex-1 bg-white rounded-2xl flex items-center px-2 py-1 shadow-sm min-h-[44px]">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={isTranscribing ? "Transcribiendo..." : "Escribe un mensaje..."}
              disabled={isTranscribing}
              className="flex-1 py-2 px-2 border-none focus:outline-none resize-none max-h-32 bg-transparent text-sm"
              rows={1}
              style={{ minHeight: '40px' }}
            />
            
            {isRecording ? (
              <button 
                onClick={stopRecording}
                className="p-2 text-red-500 hover:bg-red-50 rounded-full transition"
                title="Detener grabación"
              >
                <Square className="w-5 h-5 fill-current" />
              </button>
            ) : (
              <button 
                onClick={startRecording}
                disabled={isTranscribing}
                className={`p-2 text-gray-500 hover:bg-gray-100 rounded-full transition ${isTranscribing ? 'opacity-50' : ''}`}
                title="Grabar audio"
              >
                {isTranscribing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
          </div>
          
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isLoading || isTranscribing}
            className={`bg-[#128c7e] text-white p-3 rounded-full hover:bg-[#075e54] transition flex-shrink-0 ${(!input.trim() || isLoading || isTranscribing) ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Send className="w-5 h-5 ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}
