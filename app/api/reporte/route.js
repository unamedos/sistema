import { NextResponse } from 'next/server'
import pool from '@/lib/db'

function startEndForPeriod(period, dateStr) {
  // dateStr expected as YYYY-MM-DD or undefined
  const d = dateStr ? new Date(dateStr) : new Date()
  const start = new Date(d)
  const end = new Date(d)

  if (period === 'daily') {
    // same day
    start.setHours(0,0,0,0)
    end.setHours(23,59,59,999)
  } else if (period === 'weekly') {
    // week starting Monday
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
    // default last 30 days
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

    // Build grouping format depending on period
    let groupExpr = 'DATE(fecha_pago)'
    if (period === 'weekly') {
      // ISO week label: YEAR-WEEK
      groupExpr = "CONCAT(YEAR(fecha_pago), '-', LPAD(WEEK(fecha_pago, 3),2,'0'))"
    } else if (period === 'monthly') {
      groupExpr = "CONCAT(YEAR(fecha_pago), '-', LPAD(MONTH(fecha_pago),2,'0'))"
    }

    const sql = `SELECT ${groupExpr} AS periodo, COUNT(*) AS cantidad, SUM(monto) AS total
      FROM pagos
      WHERE fecha_pago BETWEEN ? AND ?
      GROUP BY periodo
      ORDER BY periodo DESC`;

    const [rows] = await pool.query(sql, [start.toISOString().slice(0,19).replace('T',' '), end.toISOString().slice(0,19).replace('T',' ')])

    return NextResponse.json({ results: rows })
  } catch (error) {
    console.error('/api/reporte error', error)
    return NextResponse.json({ message: 'Error interno' }, { status: 500 })
  }
}
