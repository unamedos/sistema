import { NextResponse } from 'next/server'
import pool from '@/lib/db'

export async function DELETE(request, { params }) {
  try {
    let id = params && params.id
    // fallback: parse from URL path if params not provided
    if (!id) {
      try {
        const u = new URL(request.url)
        const parts = u.pathname.split('/').filter(Boolean)
        id = parts[parts.length - 1]
      } catch (e) {
        // ignore
      }
    }

    if (!id) return NextResponse.json({ message: 'Falta id' }, { status: 400 })

    await pool.query('DELETE FROM pagos WHERE id = ?', [id])
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('/api/pagos/[id] DELETE error', err)
    return NextResponse.json({ message: 'Error interno' }, { status: 500 })
  }
}

export async function PUT(request, { params }) {
  try {
    let id = params && params.id
    if (!id) {
      try {
        const u = new URL(request.url)
        const parts = u.pathname.split('/').filter(Boolean)
        id = parts[parts.length - 1]
      } catch (e) {}
    }

    if (!id) return NextResponse.json({ message: 'Falta id' }, { status: 400 })

    const body = await request.json()
    const telefono = body.telefono || ''
    const monto = body.monto || 0
    const fecha = body.fecha || null
    const referencia = String(body.referencia || '').trim()
    if (!referencia || referencia.length < 1) {
      return NextResponse.json({ message: 'Referencia inválida' }, { status: 400 })
    }

    const ultimosSeis = referencia.slice(-6)

    // Check duplicate for other records
    const [rows] = await pool.query('SELECT id FROM pagos WHERE referencia_6_digitos = ? AND id <> ? LIMIT 1', [ultimosSeis, id])
    if (Array.isArray(rows) && rows.length > 0) {
      return NextResponse.json({ message: 'Referencia utilizada anteriormente' }, { status: 409 })
    }

    await pool.query('UPDATE pagos SET telefono = ?, monto = ?, fecha_pago = ?, referencia_6_digitos = ? WHERE id = ?', [telefono, monto, fecha, ultimosSeis, id])
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('/api/pagos/[id] PUT error', err)
    return NextResponse.json({ message: 'Error interno' }, { status: 500 })
  }
}
