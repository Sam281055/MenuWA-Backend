import { createMiddleware } from 'hono/factory'
import { getSupabaseClient } from '../lib/supabase'

export const authMiddleware = createMiddleware(async (c, next) => {
    const authHeader = c.req.header('Authorization')
    if (!authHeader) {
        return c.json({ error: 'Missing Authorization header' }, 401)
    }

    // 🔐 Cliente AUTENTICADO (JWT viaja)
    const supabase = getSupabaseClient(c.env, authHeader)

    // 1️⃣ Validar token
    const { data: authData, error: authError } =
        await supabase.auth.getUser()

    if (authError || !authData?.user) {
        return c.json({ error: 'Invalid token' }, 401)
    }

    c.set('user', authData.user)

    // 2️⃣ Resolver dominio DESDE profiles (CLAVE)
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('business_id, role')
        .single()

    if (profileError || !profile?.business_id) {
        return c.json({ error: 'User not linked to a business' }, 403)
    }

    c.set('appUser', {
        business_id: profile.business_id,
        role: profile.role,
    })

    // 3️⃣ Reusar el cliente autenticado
    c.set('supabase', supabase)

    await next()
})
