export type Client = {
  id: number;
  ownerId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  authUserId?: string | null;
  avatarUrl?: string | null;
  
  // Estatísticas de tarefas (retornadas em algumas listagens)
  taskStats?: {
    total: number;
    done: number;
    setsTotal: number;
    setsDone: number;
  };
};

// Aliases para compatibilidade com diferentes componentes
export type ClientBase = Client;
export type ClientWithStats = Client; // Adicionado para corrigir o erro de build

export type CreateClientInput = {
  ownerId?: string; // Opcional no front, o back pega da sessão
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
};

export type UpdateClientInput = {
  name?: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  active?: boolean;
};
