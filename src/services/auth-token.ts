/** Token JWT del usuario (lo guarda AuthContext en localStorage). Lo comparten api.ts y el cliente /v1. */
export const getAuthToken = (): string | null => {
    if (typeof window !== 'undefined') {
        return localStorage.getItem('token');
    }
    return null;
};
