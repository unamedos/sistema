import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
  try {
    // Read raw body first to improve error messages and logging
    const raw = await request.text();
    let body;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.error('Invalid JSON body for /api/registrar:', raw);
      return NextResponse.json({ message: 'JSON inválido en el cuerpo de la petición' }, { status: 400 });
    }

    const { telefono, monto, fecha, referencia } = body;

    console.log('POST /api/registrar body:', { telefono, monto, fecha, referencia });

    // Basic server-side validation
    if (!telefono || !referencia || monto === undefined || monto === null) {
      return NextResponse.json({ message: 'Faltan campos requeridos' }, { status: 400 });
    }

    // 1. Limpieza: Asegurar que la referencia sea texto y sin espacios
    const refString = String(referencia).trim();

    // 2. Validación: Que tenga al menos 6 números
    if (refString.length < 6) {
      return NextResponse.json(
        { message: 'La referencia debe tener al menos 6 dígitos' },
        { status: 400 }
      );
    }

    // 3. Extracción: Tomamos los últimos 6 dígitos
    const ultimosSeis = refString.slice(-6);

    // 4. Comprobar si ya existe esa referencia (evitar duplicados)
    const [existing] = await pool.query(
      'SELECT id FROM pagos WHERE referencia_6_digitos = ? LIMIT 1',
      [ultimosSeis]
    );

    if (Array.isArray(existing) && existing.length > 0) {
      return NextResponse.json(
        { message: 'Referencia utilizada anteriormente' },
        { status: 409 }
      );
    }

    // 5. Guardar en Base de Datos
    const fechaToUse = fecha && String(fecha).trim().length > 0 ? fecha : new Date();
    const montoNum = Number(monto);
    if (isNaN(montoNum)) {
      return NextResponse.json({ message: 'Monto inválido' }, { status: 400 });
    }

    let result;
    try {
      [result] = await pool.query(
        'INSERT INTO pagos (telefono, monto, fecha_pago, referencia_6_digitos) VALUES (?, ?, ?, ?)',
        [telefono, montoNum, fechaToUse, ultimosSeis]
      );
    } catch (dbErr) {
      console.error('DB error inserting pago:', dbErr);
      throw dbErr;
    }

    return NextResponse.json({ success: true, id: result.insertId });

  } catch (error) {
    // Log completo para facilitar debug en desarrollo
    console.error('Error en POST /api/registrar:', error);
    // Si es error de duplicado (Código 1062 en MySQL)
    if (error && (error.code === 'ER_DUP_ENTRY' || error.errno === 1062)) {
      return NextResponse.json(
        { message: 'Este pago ya fue registrado anteriormente.' },
        { status: 409 }
      );
    }

    // En entorno de desarrollo devuelve el mensaje de error y parte del stack para depuración.
    const devMessage = error && error.message ? String(error.message) : 'Error interno';
    const devStack = error && error.stack ? String(error.stack).split('\n').slice(0,4).join(' | ') : undefined;
    return NextResponse.json({ message: devMessage, detail: devStack }, { status: 500 });
  }
}