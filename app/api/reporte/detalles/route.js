import { NextResponse } from 'next/server'
import pool from '@/lib/db'

function startEndForPeriod(period, dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date()
  const start = new Date(d)
  const end = new Date(d)

  if (period === 'daily') {
    start.setHours(0,0,0,0)
    end.setHours(23,59,59,999)
  } else if (period === 'weekly') {
    const day = (start.getDay() + 6) % 7 // Monday=0
    start.setDate(start.getDate() - day)
    start.setHours(0,0,0,0)
    end.setDate(start.getDate() + 6)
    end.setHours(23,59,59,999)
  } else if (period === 'monthly') {
    start.setDate(1)
    start.setHours(0,0,0,0)
    end.setMonth(start.getMonth()+1)
    end.setDate(0)
    end.setHours(23,59,59,999)
  } else {
    start.setDate(start.getDate()-29)
    start.setHours(0,0,0,0)
    end.setHours(23,59,59,999)
  }

  return { start, end }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || 'daily'
    const date = searchParams.get('date') || undefined
    const { start, end } = startEndForPeriod(period, date)

    // Ensure we return a datetime string including time so frontend can display the hour
    const sql = `SELECT id, telefono, monto, DATE_FORMAT(fecha_pago, '%Y-%m-%d %H:%i:%s') AS fecha, referencia_6_digitos AS referencia FROM pagos WHERE fecha_pago BETWEEN ? AND ? ORDER BY fecha_pago DESC`;
    const [rows] = await pool.query(sql, [start.toISOString().slice(0,19).replace('T',' '), end.toISOString().slice(0,19).replace('T',' ')])

    return NextResponse.json({ results: rows })
  } catch (error) {
    console.error('/api/reporte/detalles error', error)
    return NextResponse.json({ message: 'Error interno' }, { status: 500 })
  }
}
