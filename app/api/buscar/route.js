import { NextResponse } from 'next/server'
import pool from '@/lib/db'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q') || ''

    if (!q || q.trim().length === 0) {
      return NextResponse.json({ message: 'Falta query `q`' }, { status: 400 })
    }

    const ref = String(q).trim()
    // Use last 6 digits for search (stored as referencia_6_digitos)
    const ref6 = ref.slice(-6)

    // return fecha formatted with time so frontend can display hour
    const [rows] = await pool.query(
      "SELECT id, telefono, monto, DATE_FORMAT(fecha_pago, '%Y-%m-%d %H:%i:%s') AS fecha, referencia_6_digitos AS referencia FROM pagos WHERE referencia_6_digitos = ? ORDER BY fecha_pago DESC LIMIT 100",
      [ref6]
    )

    return NextResponse.json({ results: rows })
  } catch (error) {
    console.error('API /api/buscar error', error)
    return NextResponse.json({ message: 'Error interno' }, { status: 500 })
  }
}
