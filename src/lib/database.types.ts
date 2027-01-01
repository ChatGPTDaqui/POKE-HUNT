export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  dev: {
    Tables: {
      acesso_origem: {
        Row: {
          aparelho: string
          dia: string
          modo: string
          origem: string
          passo: string
          total: number
        }
        ComputedFields: never
        Insert: {
          aparelho: string
          dia?: string
          modo: string
          origem: string
          passo: string
          total?: number
        }
        Update: {
          aparelho?: string
          dia?: string
          modo?: string
          origem?: string
          passo?: string
          total?: number
        }
        Relationships: []
      }
      admin_actions: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admins: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["dev"]["Enums"]["admin_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["dev"]["Enums"]["admin_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["dev"]["Enums"]["admin_role"]
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          contexto: NonNullable<Json>
          criado_em: string
          fonte: string
          id: string
          mensagem: string
          nivel: string
          ocorrido_em: string
          rota: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          contexto?: NonNullable<Json>
          criado_em?: string
          fonte: string
          id?: string
          mensagem: string
          nivel?: string
          ocorrido_em?: string
          rota?: string | null
          user_id?: string | null
        }
        Update: {
          contexto?: NonNullable<Json>
          criado_em?: string
          fonte?: string
          id?: string
          mensagem?: string
          nivel?: string
          ocorrido_em?: string
          rota?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      blocks: {
        Row: {
          bloqueado_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bloqueado_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          bloqueado_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          anexos: NonNullable<Json>
          body: string
          canal: string
          created_at: string
          id: string
          trainer_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          body: string
          canal?: string
          created_at?: string
          id?: string
          trainer_name: string
          user_id: string
        }
        Update: {
          anexos?: NonNullable<Json>
          body?: string
          canal?: string
          created_at?: string
          id?: string
          trainer_name?: string
          user_id?: string
        }
        Relationships: []
      }
      conquista_catalogo: {
        Row: {
          categoria: string
          id: string
          nivel: string
          ordem: number
          pontos: number
          regra: NonNullable<Json>
          secreta: boolean
        }
        ComputedFields: never
        Insert: {
          categoria: string
          id: string
          nivel: string
          ordem: number
          pontos: number
          regra: NonNullable<Json>
          secreta?: boolean
        }
        Update: {
          categoria?: string
          id?: string
          nivel?: string
          ordem?: number
          pontos?: number
          regra?: NonNullable<Json>
          secreta?: boolean
        }
        Relationships: []
      }
      creditos_tm: {
        Row: {
          item_id: string
          origem: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          origem: string
          user_id: string
        }
        Update: {
          item_id?: string
          origem?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creditos_tm_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "maquinas"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "creditos_tm_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creditos_tm_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      demo_funil: {
        Row: {
          dia: string
          passo: string
          total: number
        }
        ComputedFields: never
        Insert: {
          dia?: string
          passo: string
          total?: number
        }
        Update: {
          dia?: string
          passo?: string
          total?: number
        }
        Relationships: []
      }
      encounter_slot_rates: {
        Row: {
          percent: number
          slot: number
          slot_count: number
        }
        ComputedFields: never
        Insert: {
          percent: number
          slot: number
          slot_count: number
        }
        Update: {
          percent?: number
          slot?: number
          slot_count?: number
        }
        Relationships: []
      }
      especialidade_missao: {
        Row: {
          nivel: number
          requisitos: NonNullable<Json>
          tipo: string
          trilha: string
        }
        ComputedFields: never
        Insert: {
          nivel: number
          requisitos: NonNullable<Json>
          tipo: string
          trilha: string
        }
        Update: {
          nivel?: number
          requisitos?: NonNullable<Json>
          tipo?: string
          trilha?: string
        }
        Relationships: []
      }
      especie_traco_oculto: {
        Row: {
          species_id: string
          trait: string
        }
        ComputedFields: never
        Insert: {
          species_id: string
          trait: string
        }
        Update: {
          species_id?: string
          trait?: string
        }
        Relationships: []
      }
      fishing_encounters: {
        Row: {
          cumulative_threshold_percent: number
          fishing_group: string
          level: number
          rod_item_id: string
          slot: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          cumulative_threshold_percent: number
          fishing_group: string
          level: number
          rod_item_id: string
          slot: number
          species_id: string
        }
        Update: {
          cumulative_threshold_percent?: number
          fishing_group?: string
          level?: number
          rod_item_id?: string
          slot?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fishing_encounters_rod_item_id_fkey"
            columns: ["rod_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      formulas: {
        Row: {
          description: string | null
          expression: string
          key: string
          sort_order: number
          variables: string[]
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          expression: string
          key: string
          sort_order?: number
          variables?: string[]
        }
        Update: {
          description?: string | null
          expression?: string
          key?: string
          sort_order?: number
          variables?: string[]
        }
        Relationships: []
      }
      friendships: {
        Row: {
          amigo_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amigo_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          amigo_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      game_sessions: {
        Row: {
          ciclos: number
          closed_at: string | null
          farm_offline_em: string | null
          flushing_since: string | null
          id: string
          last_flush_at: string
          map_id: string
          poke_uid: string
          rng_draws: number
          rng_state: number
          sala_abates: number
          sala_chave: string | null
          sala_indice: number
          seed: number
          sequence_cleared: boolean
          sequence_hp: number | null
          sequence_index: number
          simulated_seconds: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ciclos?: number
          closed_at?: string | null
          farm_offline_em?: string | null
          flushing_since?: string | null
          id?: string
          last_flush_at?: string
          map_id: string
          poke_uid: string
          rng_draws?: number
          rng_state: number
          sala_abates?: number
          sala_chave?: string | null
          sala_indice?: number
          seed: number
          sequence_cleared?: boolean
          sequence_hp?: number | null
          sequence_index?: number
          simulated_seconds?: number
          started_at?: string
          user_id: string
        }
        Update: {
          ciclos?: number
          closed_at?: string | null
          farm_offline_em?: string | null
          flushing_since?: string | null
          id?: string
          last_flush_at?: string
          map_id?: string
          poke_uid?: string
          rng_draws?: number
          rng_state?: number
          sala_abates?: number
          sala_chave?: string | null
          sala_indice?: number
          seed?: number
          sequence_cleared?: boolean
          sequence_hp?: number | null
          sequence_index?: number
          simulated_seconds?: number
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_sessions_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_sessions_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      ginasio: {
        Row: {
          faixa: number
          id: string
          taxa: number
          taxa_destronar: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          faixa: number
          id: string
          taxa: number
          taxa_destronar: number
          tipo: string
        }
        Update: {
          faixa?: number
          id?: string
          taxa?: number
          taxa_destronar?: number
          tipo?: string
        }
        Relationships: []
      }
      ginasio_desafio: {
        Row: {
          criado_em: string
          desafiante_nome: string
          dia: string
          equipe_desafiante: NonNullable<Json>
          equipe_lider: NonNullable<Json>
          estado: string
          ginasio_id: string
          id: string
          lider_id: string | null
          lider_nome: string
          resolvido_em: string | null
          taxa: number
          ticks: number | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          desafiante_nome: string
          dia: string
          equipe_desafiante: NonNullable<Json>
          equipe_lider: NonNullable<Json>
          estado?: string
          ginasio_id: string
          id?: string
          lider_id?: string | null
          lider_nome: string
          resolvido_em?: string | null
          taxa: number
          ticks?: number | null
          tipo: string
          user_id: string
        }
        Update: {
          criado_em?: string
          desafiante_nome?: string
          dia?: string
          equipe_desafiante?: NonNullable<Json>
          equipe_lider?: NonNullable<Json>
          estado?: string
          ginasio_id?: string
          id?: string
          lider_id?: string | null
          lider_nome?: string
          resolvido_em?: string | null
          taxa?: number
          ticks?: number | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ginasio_desafio_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: false
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ginasio_desafio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_desafio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ginasio_lider: {
        Row: {
          candidato_em: string | null
          candidato_equipe: Json | null
          candidato_id: string | null
          candidato_nome: string | null
          candidato_ticks: number | null
          defesa: Json | null
          equipe: NonNullable<Json>
          ganhos_mandato: number
          ginasio_id: string
          lider_id: string | null
          lider_nome: string
          mandato_ate: string
        }
        ComputedFields: never
        Insert: {
          candidato_em?: string | null
          candidato_equipe?: Json | null
          candidato_id?: string | null
          candidato_nome?: string | null
          candidato_ticks?: number | null
          defesa?: Json | null
          equipe: NonNullable<Json>
          ganhos_mandato?: number
          ginasio_id: string
          lider_id?: string | null
          lider_nome: string
          mandato_ate: string
        }
        Update: {
          candidato_em?: string | null
          candidato_equipe?: Json | null
          candidato_id?: string | null
          candidato_nome?: string | null
          candidato_ticks?: number | null
          defesa?: Json | null
          equipe?: NonNullable<Json>
          ganhos_mandato?: number
          ginasio_id?: string
          lider_id?: string | null
          lider_nome?: string
          mandato_ate?: string
        }
        Relationships: [
          {
            foreignKeyName: "ginasio_lider_candidato_id_fkey"
            columns: ["candidato_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_candidato_id_fkey"
            columns: ["candidato_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: true
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ginasio_lider_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      hall_da_fama: {
        Row: {
          conquista: string
          conquistado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conquista: string
          conquistado_em?: string
          user_id: string
        }
        Update: {
          conquista?: string
          conquistado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hall_da_fama_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "hall_da_fama_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      items: {
        Row: {
          buy_price: number | null
          buy_price_atual: number | null
          capture_rate: number | null
          description: string | null
          heal_amount: number | null
          heals_full: boolean
          heals_status: string[] | null
          id: string
          kind: Database["dev"]["Enums"]["item_kind"]
          name: string
          revive_hp_percent: number | null
          sell_price: number | null
          sort_order: number
          stone_type: Database["dev"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          buy_price?: number | null
          buy_price_atual?: never
          capture_rate?: number | null
          description?: string | null
          heal_amount?: number | null
          heals_full?: boolean
          heals_status?: string[] | null
          id: string
          kind: Database["dev"]["Enums"]["item_kind"]
          name: string
          revive_hp_percent?: number | null
          sell_price?: never
          sort_order?: number
          stone_type?: Database["dev"]["Enums"]["element_type"] | null
        }
        Update: {
          buy_price?: number | null
          buy_price_atual?: never
          capture_rate?: number | null
          description?: string | null
          heal_amount?: number | null
          heals_full?: boolean
          heals_status?: string[] | null
          id?: string
          kind?: Database["dev"]["Enums"]["item_kind"]
          name?: string
          revive_hp_percent?: number | null
          sell_price?: never
          sort_order?: number
          stone_type?: Database["dev"]["Enums"]["element_type"] | null
        }
        Relationships: []
      }
      iv_sorteio_pendente: {
        Row: {
          created_at: string
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          poke_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          poke_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          poke_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iv_sorteio_pendente_poke_id_fkey"
            columns: ["poke_id"]
            isOneToOne: true
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_poke_id_fkey"
            columns: ["poke_id"]
            isOneToOne: true
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      location_encounters: {
        Row: {
          level: number
          location_id: string
          period: Database["dev"]["Enums"]["day_period"]
          slot: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          location_id: string
          period: Database["dev"]["Enums"]["day_period"]
          slot: number
          species_id: string
        }
        Update: {
          level?: number
          location_id?: string
          period?: Database["dev"]["Enums"]["day_period"]
          slot?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_encounters_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          encounter_chance_day: number | null
          encounter_chance_morn: number | null
          encounter_chance_nite: number | null
          fishing_group: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          encounter_chance_day?: number | null
          encounter_chance_morn?: number | null
          encounter_chance_nite?: number | null
          fishing_group?: string | null
          id: string
          name: string
        }
        Update: {
          encounter_chance_day?: number | null
          encounter_chance_morn?: number | null
          encounter_chance_nite?: number | null
          fishing_group?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      mail_messages: {
        Row: {
          anexo_coletado_em: string | null
          anexo_itens: NonNullable<Json>
          anexo_poke: Json | null
          assunto: string | null
          contexto_anuncio: Json | null
          corpo: string
          created_at: string
          de_id: string | null
          de_nome: string
          estado: string
          excluido_destinatario_em: string | null
          excluido_remetente_em: string | null
          id: string
          para_id: string
          read_at: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          anexo_coletado_em?: string | null
          anexo_itens?: NonNullable<Json>
          anexo_poke?: Json | null
          assunto?: string | null
          contexto_anuncio?: Json | null
          corpo?: string
          created_at?: string
          de_id?: string | null
          de_nome: string
          estado?: string
          excluido_destinatario_em?: string | null
          excluido_remetente_em?: string | null
          id?: string
          para_id: string
          read_at?: string | null
          tipo: string
        }
        Update: {
          anexo_coletado_em?: string | null
          anexo_itens?: NonNullable<Json>
          anexo_poke?: Json | null
          assunto?: string | null
          contexto_anuncio?: Json | null
          corpo?: string
          created_at?: string
          de_id?: string | null
          de_nome?: string
          estado?: string
          excluido_destinatario_em?: string | null
          excluido_remetente_em?: string | null
          id?: string
          para_id?: string
          read_at?: string | null
          tipo?: string
        }
        Relationships: []
      }
      map_encounters: {
        Row: {
          map_id: string
          max_level: number
          min_level: number
          sort_order: number
          species_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          map_id: string
          max_level: number
          min_level: number
          sort_order?: number
          species_id: string
          weight: number
        }
        Update: {
          map_id?: string
          max_level?: number
          min_level?: number
          sort_order?: number
          species_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_encounters_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "maps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      maps: {
        Row: {
          bg_theme: string
          bounds_height: number
          bounds_width: number
          continent: Database["dev"]["Enums"]["map_continent"]
          id: string
          max_level: number
          min_level: number
          name: string
          sort_order: number
          unlock_cost: number | null
        }
        ComputedFields: never
        Insert: {
          bg_theme: string
          bounds_height?: number
          bounds_width?: number
          continent: Database["dev"]["Enums"]["map_continent"]
          id: string
          max_level: number
          min_level: number
          name: string
          sort_order?: number
          unlock_cost?: number | null
        }
        Update: {
          bg_theme?: string
          bounds_height?: number
          bounds_width?: number
          continent?: Database["dev"]["Enums"]["map_continent"]
          id?: string
          max_level?: number
          min_level?: number
          name?: string
          sort_order?: number
          unlock_cost?: number | null
        }
        Relationships: []
      }
      maquinas: {
        Row: {
          especies: string[]
          golpe: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          especies: string[]
          golpe: string
          item_id: string
        }
        Update: {
          especies?: string[]
          golpe?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinas_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      market_deliveries: {
        Row: {
          claimed_at: string | null
          created_at: string
          diamonds: number
          gold: number
          id: string
          item_id: string | null
          motivo: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          diamonds?: number
          gold?: number
          id?: string
          item_id?: string | null
          motivo: string
          quantity?: number
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          diamonds?: number
          gold?: number
          id?: string
          item_id?: string | null
          motivo?: string
          quantity?: number
          user_id?: string
        }
        Relationships: []
      }
      market_listings: {
        Row: {
          apenas_oferta: boolean
          buyer_id: string | null
          created_at: string
          currency: string
          expira_em: string | null
          id: string
          incremento_minimo: number | null
          is_shiny: boolean
          iv_percent: number
          lance_minimo: number | null
          level: number
          modo: string
          poke_uid: string | null
          price: number | null
          rarity: Database["dev"]["Enums"]["rarity_tier"]
          reservado_para: string | null
          seller_id: string
          sold_at: string | null
          species_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          apenas_oferta?: boolean
          buyer_id?: string | null
          created_at?: string
          currency: string
          expira_em?: string | null
          id?: string
          incremento_minimo?: number | null
          is_shiny?: boolean
          iv_percent?: number
          lance_minimo?: number | null
          level: number
          modo?: string
          poke_uid?: string | null
          price?: number | null
          rarity: Database["dev"]["Enums"]["rarity_tier"]
          reservado_para?: string | null
          seller_id: string
          sold_at?: string | null
          species_id: string
          status?: string
        }
        Update: {
          apenas_oferta?: boolean
          buyer_id?: string | null
          created_at?: string
          currency?: string
          expira_em?: string | null
          id?: string
          incremento_minimo?: number | null
          is_shiny?: boolean
          iv_percent?: number
          lance_minimo?: number | null
          level?: number
          modo?: string
          poke_uid?: string | null
          price?: number | null
          rarity?: Database["dev"]["Enums"]["rarity_tier"]
          reservado_para?: string | null
          seller_id?: string
          sold_at?: string | null
          species_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      market_offers: {
        Row: {
          buyer_id: string
          created_at: string
          currency: string
          id: string
          listing_id: string
          resolved_at: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          created_at?: string
          currency: string
          id?: string
          listing_id: string
          resolved_at?: string | null
          status?: string
          valor: number
        }
        Update: {
          buyer_id?: string
          created_at?: string
          currency?: string
          id?: string
          listing_id?: string
          resolved_at?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "market_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "mercado_anuncios_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      market_orders: {
        Row: {
          closed_at: string | null
          created_at: string
          gold_retido: number
          id: string
          item_id: string
          quantity: number
          remaining: number
          side: string
          status: string
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          gold_retido?: number
          id?: string
          item_id: string
          quantity: number
          remaining: number
          side: string
          status?: string
          unit_price: number
          user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          gold_retido?: number
          id?: string
          item_id?: string
          quantity?: number
          remaining?: number
          side?: string
          status?: string
          unit_price?: number
          user_id?: string
        }
        Relationships: []
      }
      market_trades: {
        Row: {
          buyer_id: string | null
          created_at: string
          currency: string
          id: string
          is_shiny: boolean | null
          item_id: string | null
          iv_faixa: string | null
          kind: string
          quantity: number
          seller_id: string | null
          species_id: string | null
          taxa: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_faixa?: string | null
          kind: string
          quantity?: number
          seller_id?: string | null
          species_id?: string | null
          taxa?: number
          unit_price: number
        }
        Update: {
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_faixa?: string | null
          kind?: string
          quantity?: number
          seller_id?: string | null
          species_id?: string | null
          taxa?: number
          unit_price?: number
        }
        Relationships: []
      }
      missao_cadeia: {
        Row: {
          alvo: number
          eh_ultima: boolean
          posicao: number
          recompensa: number
          species_id: string
          tipo: Database["public"]["Enums"]["element_type"]
        }
        ComputedFields: never
        Insert: {
          alvo: number
          eh_ultima: boolean
          posicao: number
          recompensa: number
          species_id: string
          tipo: Database["public"]["Enums"]["element_type"]
        }
        Update: {
          alvo?: number
          eh_ultima?: boolean
          posicao?: number
          recompensa?: number
          species_id?: string
          tipo?: Database["public"]["Enums"]["element_type"]
        }
        Relationships: []
      }
      moves: {
        Row: {
          accuracy: number
          always_hits: boolean
          aoe_radius: number | null
          category: Database["dev"]["Enums"]["move_category"]
          fixed_damage_mode: string | null
          id: string
          multi_hit: boolean
          name: string
          power: number
          pp: number
          priority: number
          recoil_fraction: number | null
          target: Database["dev"]["Enums"]["move_target"]
          type: Database["dev"]["Enums"]["element_type"]
        }
        ComputedFields: never
        Insert: {
          accuracy: number
          always_hits?: boolean
          aoe_radius?: number | null
          category: Database["dev"]["Enums"]["move_category"]
          fixed_damage_mode?: string | null
          id: string
          multi_hit?: boolean
          name: string
          power: number
          pp: number
          priority?: number
          recoil_fraction?: number | null
          target?: Database["dev"]["Enums"]["move_target"]
          type: Database["dev"]["Enums"]["element_type"]
        }
        Update: {
          accuracy?: number
          always_hits?: boolean
          aoe_radius?: number | null
          category?: Database["dev"]["Enums"]["move_category"]
          fixed_damage_mode?: string | null
          id?: string
          multi_hit?: boolean
          name?: string
          power?: number
          pp?: number
          priority?: number
          recoil_fraction?: number | null
          target?: Database["dev"]["Enums"]["move_target"]
          type?: Database["dev"]["Enums"]["element_type"]
        }
        Relationships: []
      }
      ovo_catalogo: {
        Row: {
          base_id: string
          bioma: string
          peso: number
          species_id: string
          trait_oculta: string | null
          traits: string[]
        }
        ComputedFields: never
        Insert: {
          base_id: string
          bioma: string
          peso: number
          species_id: string
          trait_oculta?: string | null
          traits?: string[]
        }
        Update: {
          base_id?: string
          bioma?: string
          peso?: number
          species_id?: string
          trait_oculta?: string | null
          traits?: string[]
        }
        Relationships: []
      }
      player_auto_catch_rules: {
        Row: {
          ball_item_id: string
          created_at: string
          id: string
          species_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ball_item_id: string
          created_at?: string
          id?: string
          species_id: string
          user_id: string
        }
        Update: {
          ball_item_id?: string
          created_at?: string
          id?: string
          species_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_auto_catch_rules_ball_item_id_fkey"
            columns: ["ball_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_conquista_avaliacao: {
        Row: {
          avaliado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avaliado_em?: string
          user_id: string
        }
        Update: {
          avaliado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_conquista_avaliacao_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_conquista_avaliacao_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_conquistas: {
        Row: {
          conquista_id: string
          conquistado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conquista_id: string
          conquistado_em?: string
          user_id: string
        }
        Update: {
          conquista_id?: string
          conquistado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_conquistas_conquista_id_fkey"
            columns: ["conquista_id"]
            isOneToOne: false
            referencedRelation: "conquista_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_conquistas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_conquistas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_contador: {
        Row: {
          chave: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          user_id: string
          valor?: number
        }
        Update: {
          chave?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_contador_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_contador_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_contratos: {
        Row: {
          alvo: number
          base: number
          base_id: string
          chave: string | null
          criado_em: string
          dia: string
          raridade: string
          reivindicado: boolean
          slot: number
          species_id: string
          tipo: string
          user_id: string
          uso: boolean
        }
        ComputedFields: never
        Insert: {
          alvo: number
          base?: number
          base_id: string
          chave?: string | null
          criado_em?: string
          dia: string
          raridade: string
          reivindicado?: boolean
          slot: number
          species_id: string
          tipo: string
          user_id: string
          uso?: boolean
        }
        Update: {
          alvo?: number
          base?: number
          base_id?: string
          chave?: string | null
          criado_em?: string
          dia?: string
          raridade?: string
          reivindicado?: boolean
          slot?: number
          species_id?: string
          tipo?: string
          user_id?: string
          uso?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "player_contratos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_contratos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_diario: {
        Row: {
          abates_base: number
          coletados: string[]
          dia: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abates_base: number
          coletados?: string[]
          dia: string
          user_id: string
        }
        Update: {
          abates_base?: number
          coletados?: string[]
          dia?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_diario_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_diario_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_especialidades: {
        Row: {
          dano_nivel: number
          defesa_nivel: number
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dano_nivel?: number
          defesa_nivel?: number
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          dano_nivel?: number
          defesa_nivel?: number
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_especialidades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_especialidades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_insignias: {
        Row: {
          ginasio_id: string
          obtida_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ginasio_id: string
          obtida_em?: string
          user_id: string
        }
        Update: {
          ginasio_id?: string
          obtida_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_insignias_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: false
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_insignias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_insignias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_items: {
        Row: {
          item_id: string
          locked: boolean
          quantity: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          locked?: boolean
          quantity?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          item_id?: string
          locked?: boolean
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_missoes_reivindicadas: {
        Row: {
          claimed_at: string
          species_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          species_id: string
          tipo: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          species_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_missoes_reivindicadas_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_missoes_reivindicadas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_missoes_reivindicadas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_mural: {
        Row: {
          dia: string
          refreshes: number
          troca_de_uso: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          refreshes?: number
          troca_de_uso?: string | null
          user_id: string
        }
        Update: {
          dia?: string
          refreshes?: number
          troca_de_uso?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_mural_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_mural_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_ovos: {
        Row: {
          abates_restantes: number
          criado_em: string
          id: string
          na_equipe: boolean
          raridade: string
          shiny: boolean
          species_id: string
          user_id: string
          vinculado: boolean
        }
        ComputedFields: never
        Insert: {
          abates_restantes: number
          criado_em?: string
          id?: string
          na_equipe?: boolean
          raridade: string
          shiny?: boolean
          species_id: string
          user_id: string
          vinculado?: boolean
        }
        Update: {
          abates_restantes?: number
          criado_em?: string
          id?: string
          na_equipe?: boolean
          raridade?: string
          shiny?: boolean
          species_id?: string
          user_id?: string
          vinculado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "player_ovos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_ovos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_pokedex: {
        Row: {
          normal_kills: number
          shiny_kills: number
          species_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          normal_kills?: number
          shiny_kills?: number
          species_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          normal_kills?: number
          shiny_kills?: number
          species_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_pokedex_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_pokedex_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_pokedex_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      players: {
        Row: {
          active_team_index: number
          auto_catch_config: NonNullable<Json>
          auto_lure_config: NonNullable<Json>
          auto_pot_rules: NonNullable<Json>
          auto_sell_config: NonNullable<Json>
          auto_status_config: NonNullable<Json>
          auto_toggles: NonNullable<Json>
          avatar: string | null
          bioma_progress: NonNullable<Json>
          bonus_exp_ate: string | null
          created_at: string
          current_map_id: string | null
          diamonds: number
          gold: number
          perf_stats: NonNullable<Json>
          profissoes: NonNullable<Json>
          skin_treinador: string | null
          titulo: string | null
          trainer_exp: number
          trainer_level: number
          trainer_name: string
          unlocked_continents: string[]
          unlocked_maps: string[]
          updated_at: string
          user_id: string
          vitrine: string[]
        }
        ComputedFields: never
        Insert: {
          active_team_index?: number
          auto_catch_config?: NonNullable<Json>
          auto_lure_config?: NonNullable<Json>
          auto_pot_rules?: NonNullable<Json>
          auto_sell_config?: NonNullable<Json>
          auto_status_config?: NonNullable<Json>
          auto_toggles?: NonNullable<Json>
          avatar?: string | null
          bioma_progress?: NonNullable<Json>
          bonus_exp_ate?: string | null
          created_at?: string
          current_map_id?: string | null
          diamonds?: number
          gold?: number
          perf_stats?: NonNullable<Json>
          profissoes?: NonNullable<Json>
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number
          trainer_level?: number
          trainer_name?: string
          unlocked_continents?: string[]
          unlocked_maps?: string[]
          updated_at?: string
          user_id: string
          vitrine?: string[]
        }
        Update: {
          active_team_index?: number
          auto_catch_config?: NonNullable<Json>
          auto_lure_config?: NonNullable<Json>
          auto_pot_rules?: NonNullable<Json>
          auto_sell_config?: NonNullable<Json>
          auto_status_config?: NonNullable<Json>
          auto_toggles?: NonNullable<Json>
          avatar?: string | null
          bioma_progress?: NonNullable<Json>
          bonus_exp_ate?: string | null
          created_at?: string
          current_map_id?: string | null
          diamonds?: number
          gold?: number
          perf_stats?: NonNullable<Json>
          profissoes?: NonNullable<Json>
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number
          trainer_level?: number
          trainer_name?: string
          unlocked_continents?: string[]
          unlocked_maps?: string[]
          updated_at?: string
          user_id?: string
          vitrine?: string[]
        }
        Relationships: []
      }
      pokemon_instances: {
        Row: {
          active_abilities: string[] | null
          created_at: string
          disabled_abilities: NonNullable<Json>
          exp: number
          golpes_de_maquina: string[]
          hp: number
          id: string
          is_shiny: boolean
          item_segurado: string | null
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          location: Database["dev"]["Enums"]["pokemon_location"]
          locked: boolean
          nature: string | null
          origem: string
          original_trainer: string | null
          rarity: Database["dev"]["Enums"]["rarity_tier"]
          species_id: string
          stat_atk_esp: number
          stat_atk_fis: number
          stat_def: number
          stat_def_esp: number
          stat_hp: number
          stat_speed: number
          status: string | null
          status_turns: number | null
          team_slot: number | null
          trait: string | null
          unlocked_abilities: string[]
          updated_at: string
          user_id: string
          vinculado: boolean
        }
        ComputedFields: never
        Insert: {
          active_abilities?: string[] | null
          created_at?: string
          disabled_abilities?: NonNullable<Json>
          exp?: number
          golpes_de_maquina?: string[]
          hp: number
          id?: string
          is_shiny?: boolean
          item_segurado?: string | null
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level?: number
          location: Database["dev"]["Enums"]["pokemon_location"]
          locked?: boolean
          nature?: string | null
          origem?: string
          original_trainer?: string | null
          rarity?: Database["dev"]["Enums"]["rarity_tier"]
          species_id: string
          stat_atk_esp: number
          stat_atk_fis: number
          stat_def: number
          stat_def_esp: number
          stat_hp: number
          stat_speed: number
          status?: string | null
          status_turns?: number | null
          team_slot?: number | null
          trait?: string | null
          unlocked_abilities?: string[]
          updated_at?: string
          user_id: string
          vinculado?: boolean
        }
        Update: {
          active_abilities?: string[] | null
          created_at?: string
          disabled_abilities?: NonNullable<Json>
          exp?: number
          golpes_de_maquina?: string[]
          hp?: number
          id?: string
          is_shiny?: boolean
          item_segurado?: string | null
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          level?: number
          location?: Database["dev"]["Enums"]["pokemon_location"]
          locked?: boolean
          nature?: string | null
          origem?: string
          original_trainer?: string | null
          rarity?: Database["dev"]["Enums"]["rarity_tier"]
          species_id?: string
          stat_atk_esp?: number
          stat_atk_fis?: number
          stat_def?: number
          stat_def_esp?: number
          stat_hp?: number
          stat_speed?: number
          status?: string | null
          status_turns?: number | null
          team_slot?: number | null
          trait?: string | null
          unlocked_abilities?: string[]
          updated_at?: string
          user_id?: string
          vinculado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pokemon_instances_item_segurado_fkey"
            columns: ["item_segurado"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      presenca_de_aparelho: {
        Row: {
          session_id: string
          user_id: string
          visto_em: string
        }
        ComputedFields: never
        Insert: {
          session_id: string
          user_id: string
          visto_em?: string
        }
        Update: {
          session_id?: string
          user_id?: string
          visto_em?: string
        }
        Relationships: []
      }
      primeira_sessao: {
        Row: {
          aparelho: string | null
          atualizado_em: string
          marcos: NonNullable<Json>
          modo: string | null
          origem: string | null
          segundos: number
          ultima_tela: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          atualizado_em?: string
          marcos?: NonNullable<Json>
          modo?: string | null
          origem?: string | null
          segundos?: number
          ultima_tela: string
          user_id: string
        }
        Update: {
          aparelho?: string | null
          atualizado_em?: string
          marcos?: NonNullable<Json>
          modo?: string | null
          origem?: string | null
          segundos?: number
          ultima_tela?: string
          user_id?: string
        }
        Relationships: []
      }
      pvp_bots: {
        Row: {
          criado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_bots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_bots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_historico: {
        Row: {
          anfitriao_id: string
          convidado_id: string
          encerrada_em: string
          id: string
          modo: string
          pdl_delta_anfitriao: number | null
          pdl_delta_convidado: number | null
          sessao_id: string
          vencedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          convidado_id: string
          encerrada_em?: string
          id?: string
          modo?: string
          pdl_delta_anfitriao?: number | null
          pdl_delta_convidado?: number | null
          sessao_id: string
          vencedor_id?: string | null
        }
        Update: {
          anfitriao_id?: string
          convidado_id?: string
          encerrada_em?: string
          id?: string
          modo?: string
          pdl_delta_anfitriao?: number | null
          pdl_delta_convidado?: number | null
          sessao_id?: string
          vencedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pvp_historico_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_moldura: {
        Row: {
          moldura: string
          obtida_em: string
          temporada: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          moldura: string
          obtida_em?: string
          temporada: string
          user_id: string
        }
        Update: {
          moldura?: string
          obtida_em?: string
          temporada?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_moldura_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_moldura_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_preset: {
        Row: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          nome?: string
          posicao: number
          slots?: NonNullable<Json>
          tipo: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          nome?: string
          posicao?: number
          slots?: NonNullable<Json>
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_preset_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_preset_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_rank: {
        Row: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        ComputedFields: never
        Insert: {
          derrotas?: number
          divisao?: string
          mmr?: number
          moldura_equipada?: string | null
          partidas?: number
          partidas_hoje?: number
          pdl?: number
          reset_em?: string
          user_id: string
          vitorias?: number
        }
        Update: {
          derrotas?: number
          divisao?: string
          mmr?: number
          moldura_equipada?: string | null
          partidas?: number
          partidas_hoje?: number
          pdl?: number
          reset_em?: string
          user_id?: string
          vitorias?: number
        }
        Relationships: [
          {
            foreignKeyName: "pvp_rank_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_rank_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_sessao: {
        Row: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          anfitriao_poke?: Json | null
          anfitriao_pokemon_id?: string | null
          anfitriao_reporte?: string | null
          anfitriao_time?: Json | null
          convidado_id: string
          convidado_poke?: Json | null
          convidado_pokemon_id?: string | null
          convidado_reporte?: string | null
          convidado_time?: Json | null
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          modo?: string
          vencedor_id?: string | null
        }
        Update: {
          anfitriao_id?: string
          anfitriao_poke?: Json | null
          anfitriao_pokemon_id?: string | null
          anfitriao_reporte?: string | null
          anfitriao_time?: Json | null
          convidado_id?: string
          convidado_poke?: Json | null
          convidado_pokemon_id?: string | null
          convidado_reporte?: string | null
          convidado_time?: Json | null
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          modo?: string
          vencedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pvp_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_reporte_fkey"
            columns: ["anfitriao_reporte"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_reporte_fkey"
            columns: ["anfitriao_reporte"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_reporte_fkey"
            columns: ["convidado_reporte"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_reporte_fkey"
            columns: ["convidado_reporte"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_temporada_estado: {
        Row: {
          id: boolean
          temporada: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          temporada: string
        }
        Update: {
          id?: boolean
          temporada?: string
        }
        Relationships: []
      }
      pvp_temporada_pico: {
        Row: {
          melhor_indice: number
          temporada: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          melhor_indice?: number
          temporada: string
          user_id: string
        }
        Update: {
          melhor_indice?: number
          temporada?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_temporada_pico_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_temporada_pico_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      recados: {
        Row: {
          criado_em: string
          id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          texto: string
        }
        Update: {
          criado_em?: string
          id?: string
          texto?: string
        }
        Relationships: []
      }
      recompensa_concedida: {
        Row: {
          chave: string
          concedido_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          concedido_em?: string
          user_id: string
        }
        Update: {
          chave?: string
          concedido_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recompensa_concedida_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "recompensa_concedida_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      reset_global: {
        Row: {
          id: boolean
          reset_em: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          reset_em: string
        }
        Update: {
          id?: boolean
          reset_em?: string
        }
        Relationships: []
      }
      retorno_contatos: {
        Row: {
          ativado_em: string | null
          enviado_em: string
          faixa: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativado_em?: string | null
          enviado_em?: string
          faixa: string
          user_id: string
        }
        Update: {
          ativado_em?: string | null
          enviado_em?: string
          faixa?: string
          user_id?: string
        }
        Relationships: []
      }
      retorno_saida: {
        Row: {
          saiu_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          saiu_em?: string
          user_id: string
        }
        Update: {
          saiu_em?: string
          user_id?: string
        }
        Relationships: []
      }
      sala_protetor: {
        Row: {
          encounter_id: string
          hp_atual: number
          is_shiny: boolean
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          nature: string | null
          rarity: string
          session_id: string
          species_id: string
          tipo: string
          trait: string | null
          uid: string
        }
        ComputedFields: never
        Insert: {
          encounter_id: string
          hp_atual: number
          is_shiny: boolean
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          nature?: string | null
          rarity: string
          session_id: string
          species_id: string
          tipo: string
          trait?: string | null
          uid: string
        }
        Update: {
          encounter_id?: string
          hp_atual?: number
          is_shiny?: boolean
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          level?: number
          nature?: string | null
          rarity?: string
          session_id?: string
          species_id?: string
          tipo?: string
          trait?: string | null
          uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "sala_protetor_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      spawn_tiers: {
        Row: {
          key: string
          sort_order: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          key: string
          sort_order: number
          weight: number
        }
        Update: {
          key?: string
          sort_order?: number
          weight?: number
        }
        Relationships: []
      }
      species: {
        Row: {
          base_atk_esp: number
          base_atk_fis: number
          base_def: number
          base_def_esp: number
          base_exp: number
          base_hp: number
          base_speed: number
          catch_rate: number
          dex_number: number
          evolves_at_level: number | null
          evolves_to: string | null
          growth_curve: string
          height_m: number | null
          id: string
          is_legendary: boolean
          is_special_evolution: boolean
          name: string
          spawn_tier: string
          type1: Database["dev"]["Enums"]["element_type"]
          type2: Database["dev"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          base_atk_esp: number
          base_atk_fis: number
          base_def: number
          base_def_esp: number
          base_exp: number
          base_hp: number
          base_speed: number
          catch_rate: number
          dex_number: number
          evolves_at_level?: number | null
          evolves_to?: string | null
          growth_curve: string
          height_m?: number | null
          id: string
          is_legendary?: boolean
          is_special_evolution?: boolean
          name: string
          spawn_tier: string
          type1: Database["dev"]["Enums"]["element_type"]
          type2?: Database["dev"]["Enums"]["element_type"] | null
        }
        Update: {
          base_atk_esp?: number
          base_atk_fis?: number
          base_def?: number
          base_def_esp?: number
          base_exp?: number
          base_hp?: number
          base_speed?: number
          catch_rate?: number
          dex_number?: number
          evolves_at_level?: number | null
          evolves_to?: string | null
          growth_curve?: string
          height_m?: number | null
          id?: string
          is_legendary?: boolean
          is_special_evolution?: boolean
          name?: string
          spawn_tier?: string
          type1?: Database["dev"]["Enums"]["element_type"]
          type2?: Database["dev"]["Enums"]["element_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "species_evolves_to_fkey"
            columns: ["evolves_to"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_spawn_tier_fkey"
            columns: ["spawn_tier"]
            isOneToOne: false
            referencedRelation: "spawn_tiers"
            referencedColumns: ["key"]
          },
        ]
      }
      species_evolution_options: {
        Row: {
          evolves_at_level: number
          evolves_to: string
          is_special_evolution: boolean
          ordem: number
          species_id: string
          stone_type: Database["public"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          evolves_at_level: number
          evolves_to: string
          is_special_evolution?: boolean
          ordem?: number
          species_id: string
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Update: {
          evolves_at_level?: number
          evolves_to?: string
          is_special_evolution?: boolean
          ordem?: number
          species_id?: string
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "species_evolution_options_evolves_to_fkey"
            columns: ["evolves_to"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_evolution_options_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      species_moves: {
        Row: {
          level_req: number
          move_id: string
          sort_order: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          level_req: number
          move_id: string
          sort_order?: number
          species_id: string
        }
        Update: {
          level_req?: number
          move_id?: string
          sort_order?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "species_moves_move_id_fkey"
            columns: ["move_id"]
            isOneToOne: false
            referencedRelation: "moves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_moves_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      sugestoes: {
        Row: {
          criada_em: string
          id: number
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          id?: never
          texto: string
          user_id: string
        }
        Update: {
          criada_em?: string
          id?: never
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      talento_catalogo: {
        Row: {
          arvore: string
          camada: number
          id: string
          marco: boolean
          max_nivel: number
        }
        ComputedFields: never
        Insert: {
          arvore: string
          camada: number
          id: string
          marco?: boolean
          max_nivel: number
        }
        Update: {
          arvore?: string
          camada?: number
          id?: string
          marco?: boolean
          max_nivel?: number
        }
        Relationships: []
      }
      tempo_jogado_arquivado: {
        Row: {
          atualizado_em: string
          segundos: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          segundos?: number
          user_id: string
        }
        Update: {
          atualizado_em?: string
          segundos?: number
          user_id?: string
        }
        Relationships: []
      }
      troca_log: {
        Row: {
          anfitriao_id: string
          convidado_id: string
          executada_em: string
          id: string
          oferta: NonNullable<Json>
          sessao_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          convidado_id: string
          executada_em?: string
          id?: string
          oferta: NonNullable<Json>
          sessao_id: string
          versao: number
        }
        Update: {
          anfitriao_id?: string
          convidado_id?: string
          executada_em?: string
          id?: string
          oferta?: NonNullable<Json>
          sessao_id?: string
          versao?: number
        }
        Relationships: []
      }
      troca_oferta: {
        Row: {
          criada_em: string
          dono_id: string
          id: string
          is_shiny: boolean | null
          item_id: string | null
          iv_percent: number | null
          level: number | null
          poke: Json | null
          poke_uid: string | null
          quantidade: number
          rarity: Database["dev"]["Enums"]["rarity_tier"] | null
          sessao_id: string
          species_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          dono_id: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_percent?: number | null
          level?: number | null
          poke?: Json | null
          poke_uid?: string | null
          quantidade?: number
          rarity?: Database["dev"]["Enums"]["rarity_tier"] | null
          sessao_id: string
          species_id?: string | null
          tipo: string
        }
        Update: {
          criada_em?: string
          dono_id?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_percent?: number | null
          level?: number | null
          poke?: Json | null
          poke_uid?: string | null
          quantidade?: number
          rarity?: Database["dev"]["Enums"]["rarity_tier"] | null
          sessao_id?: string
          species_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "troca_oferta_dono_id_fkey"
            columns: ["dono_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_oferta_dono_id_fkey"
            columns: ["dono_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_oferta_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "troca_sessao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      troca_sessao: {
        Row: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          atualizada_em?: string
          convidado_id: string
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          versao?: number
          versao_confirmada_anfitriao?: number | null
          versao_confirmada_convidado?: number | null
        }
        Update: {
          anfitriao_id?: string
          atualizada_em?: string
          convidado_id?: string
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          versao?: number
          versao_confirmada_anfitriao?: number | null
          versao_confirmada_convidado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "troca_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      type_chart: {
        Row: {
          attacking_type: Database["dev"]["Enums"]["element_type"]
          defending_type: Database["dev"]["Enums"]["element_type"]
          multiplier: number
        }
        ComputedFields: never
        Insert: {
          attacking_type: Database["dev"]["Enums"]["element_type"]
          defending_type: Database["dev"]["Enums"]["element_type"]
          multiplier: number
        }
        Update: {
          attacking_type?: Database["dev"]["Enums"]["element_type"]
          defending_type?: Database["dev"]["Enums"]["element_type"]
          multiplier?: number
        }
        Relationships: []
      }
    }
    Views: {
      mercado_anuncios_ativos: {
        Row: {
          apenas_oferta: boolean | null
          buyer_id: string | null
          created_at: string | null
          currency: string | null
          expira_em: string | null
          id: string | null
          incremento_minimo: number | null
          is_shiny: boolean | null
          iv_atk_esp: number | null
          iv_atk_fis: number | null
          iv_def: number | null
          iv_def_esp: number | null
          iv_hp: number | null
          iv_percent: number | null
          iv_speed: number | null
          lance_minimo: number | null
          level: number | null
          melhor_oferta: number | null
          modo: string | null
          nature: string | null
          ofertas: number | null
          poke: Json | null
          poke_uid: string | null
          price: number | null
          rarity: Database["dev"]["Enums"]["rarity_tier"] | null
          reservado_nome: string | null
          reservado_para: string | null
          seller_id: string | null
          sold_at: string | null
          species_id: string | null
          status: string | null
          vendedor: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      mercado_historico_grupos: {
        Row: {
          currency: string | null
          dia: string | null
          is_shiny: boolean | null
          iv_faixa: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          species_id: string | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_historico_itens: {
        Row: {
          currency: string | null
          dia: string | null
          item_id: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_historico_pokes: {
        Row: {
          currency: string | null
          dia: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          species_id: string | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_ofertas_recebidas: {
        Row: {
          buyer_id: string | null
          comprador: string | null
          created_at: string | null
          currency: string | null
          id: string | null
          is_shiny: boolean | null
          level: number | null
          listing_id: string | null
          resolved_at: string | null
          seller_id: string | null
          species_id: string | null
          status: string | null
          valor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "market_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "mercado_anuncios_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      mercado_resumo_historico_itens: {
        Row: {
          currency: string | null
          item_id: string | null
          mediana_24h: number | null
          mediana_7d: number | null
          negocios_30d: number | null
          volume_24h: number | null
          volume_30d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_resumo_historico_pokes: {
        Row: {
          currency: string | null
          mediana_24h: number | null
          mediana_7d: number | null
          negocios_30d: number | null
          species_id: string | null
          volume_24h: number | null
          volume_30d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_resumo_itens: {
        Row: {
          em_compra: number | null
          em_venda: number | null
          item_id: string | null
          melhor_compra: number | null
          melhor_venda: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      ranking_pokemon: {
        Row: {
          created_at: string | null
          disabled_abilities: Json | null
          exp: number | null
          hp: number | null
          id: string | null
          is_shiny: boolean | null
          iv_atk_esp: number | null
          iv_atk_fis: number | null
          iv_def: number | null
          iv_def_esp: number | null
          iv_hp: number | null
          iv_speed: number | null
          level: number | null
          location: Database["dev"]["Enums"]["pokemon_location"] | null
          locked: boolean | null
          original_trainer: string | null
          rarity: Database["dev"]["Enums"]["rarity_tier"] | null
          species_id: string | null
          stat_atk_esp: number | null
          stat_atk_fis: number | null
          stat_def: number | null
          stat_def_esp: number | null
          stat_hp: number | null
          stat_speed: number | null
          team_slot: number | null
          treinador: string | null
          unlocked_abilities: string[] | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pokemon_instances_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      treinadores_publico: {
        Row: {
          avatar: string | null
          eh_bot: boolean | null
          skin_treinador: string | null
          titulo: string | null
          trainer_exp: number | null
          trainer_level: number | null
          trainer_name: string | null
          user_id: string | null
          vitrine: string[] | null
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          eh_bot?: never
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number | null
          trainer_level?: number | null
          trainer_name?: string | null
          user_id?: string | null
          vitrine?: string[] | null
        }
        Update: {
          avatar?: string | null
          eh_bot?: never
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number | null
          trainer_level?: number | null
          trainer_name?: string | null
          user_id?: string | null
          vitrine?: string[] | null
        }
        Relationships: []
      }
    }
    Functions: {
      _alvo_da_prova_de_profissao: {
        Args: { p_arvore: string; p_camada: number }
        Returns: number
      }
      _aplicar_resultado_ginasio: {
        Args: { p_desafio: string; p_resultado: string; p_ticks: number }
        Returns: Json
      }
      _aviso_de_ginasio: {
        Args: { p_assunto: string; p_corpo: string; p_para: string }
        Returns: undefined
      }
      _calcular_stat: {
        Args: {
          p_base: number
          p_is_hp: boolean
          p_iv: number
          p_level: number
        }
        Returns: number
      }
      _calcular_stats:
        | {
            Args: {
              p_is_shiny: boolean
              p_iv_atk_esp: number
              p_iv_atk_fis: number
              p_iv_def: number
              p_iv_def_esp: number
              p_iv_hp: number
              p_iv_speed: number
              p_level: number
              p_rarity: string
              p_species: Omit<
                Database["dev"]["Tables"]["species"]["Row"],
                Database["dev"]["Tables"]["species"]["ComputedFields"]
              >
            }
            Returns: {
              stat_atk_esp: number
              stat_atk_fis: number
              stat_def: number
              stat_def_esp: number
              stat_hp: number
              stat_speed: number
            }[]
          }
        | {
            Args: {
              p_is_shiny: boolean
              p_iv_atk_esp: number
              p_iv_atk_fis: number
              p_iv_def: number
              p_iv_def_esp: number
              p_iv_hp: number
              p_iv_speed: number
              p_level: number
              p_nature: string
              p_rarity: string
              p_species: Omit<
                Database["dev"]["Tables"]["species"]["Row"],
                Database["dev"]["Tables"]["species"]["ComputedFields"]
              >
            }
            Returns: {
              stat_atk_esp: number
              stat_atk_fis: number
              stat_def: number
              stat_def_esp: number
              stat_hp: number
              stat_speed: number
            }[]
          }
      _cartao_pvp_json: { Args: { p_user: string }; Returns: Json }
      _conceder_eevee_do_lance: {
        Args: { p_substitui_poke_uid?: string; p_user_id: string }
        Returns: boolean
      }
      _conceder_presente_de_ano_novo: {
        Args: { p_user: string }
        Returns: undefined
      }
      _defesa_viva: { Args: { p_defesa: Json; p_user: string }; Returns: Json }
      _desafios_de_ginasio: { Args: { p_user: string }; Returns: number }
      _descontar_abates_dos_ovos: {
        Args: { p_abates: number; p_user: string }
        Returns: undefined
      }
      _devolver_oferta: { Args: { p_sessao_id: string }; Returns: undefined }
      _dia_do_diario: { Args: Record<PropertyKey, never>; Returns: string }
      _equipe_de_ginasio: { Args: { p_user: string }; Returns: Json }
      _executar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _exigir_caca_salva: { Args: { p_user: string }; Returns: undefined }
      _indice_divisao_pvp: { Args: { p_divisao: string }; Returns: number }
      _insignias_da_liga: {
        Args: { p_faixa: number; p_user: string }
        Returns: number
      }
      _mesa_aberta_minha: {
        Args: { p_eu: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _moldura_da_conquista: { Args: { p_conquista: string }; Returns: string }
      _motivo_de_equipe_invalida: {
        Args: { p_equipe: Json; p_tipo: string }
        Returns: string
      }
      _motivo_de_nivel_no_ginasio: {
        Args: { p_equipe: Json; p_nivel: number }
        Returns: string
      }
      _mult_natureza: {
        Args: { p_nature: string; p_stat: string }
        Returns: number
      }
      _mural_json: {
        Args: { p_dia: string; p_user: string; p_uso: boolean }
        Returns: Json
      }
      _nome_do_ginasio: { Args: { p_id: string }; Returns: string }
      _preencher_mural: {
        Args: { p_dia: string; p_user: string; p_uso: boolean }
        Returns: undefined
      }
      _prova_de_profissao: {
        Args: { p_arvore: string; p_camada: number; p_user: string }
        Returns: number
      }
      _rotacionar_mandatos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _sequencia_do_diario: {
        Args: { p_dia: string; p_user: string }
        Returns: number
      }
      _sortear_contrato: {
        Args: { p_dia: string; p_slot: number; p_user: string }
        Returns: undefined
      }
      _sortear_contrato_de_uso: {
        Args: { p_dia: string; p_slot: number; p_user: string }
        Returns: undefined
      }
      _sortear_eevee_do_lance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      _temporada_pvp: { Args: { p_quando?: string }; Returns: string }
      _troca_teto_por_lado: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      _upsert_linhas: {
        Args: {
          p_conflito: string
          p_filtro?: string
          p_linhas: Json
          p_tabela: string
          p_user?: string
        }
        Returns: undefined
      }
      _vagas_validas: { Args: { p_slots: Json; p_user: string }; Returns: Json }
      _valor_venda_poke: {
        Args: { p_base_exp: number; p_level: number; p_rarity: string }
        Returns: number
      }
      abrir_dia: { Args: Record<PropertyKey, never>; Returns: Json }
      abrir_janela_do_flush: {
        Args: {
          p_ancora_lida: string
          p_com_bag: boolean
          p_com_dex: boolean
          p_marca: string
          p_nova_ancora: string
          p_session_id: string
          p_user: string
        }
        Returns: Json
      }
      abrir_presente_de_ano_novo: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      abrir_pvp: {
        Args: { p_convidado_id: string; p_poke: Json; p_pokemon_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      abrir_pvp_time: {
        Args: { p_convidado_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      abrir_troca: {
        Args: { p_convidado_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_pvp: {
        Args: { p_poke: Json; p_pokemon_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_pvp_time: {
        Args: { p_pokemon_ids: string[]; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      alternar_habilidade: {
        Args: { p_ability_id: string; p_poke_id: string }
        Returns: Json
      }
      alternar_trava_item: { Args: { p_item_id: string }; Returns: Json }
      alternar_trava_poke: { Args: { p_poke_id: string }; Returns: Json }
      amigos_detalhados: { Args: Record<PropertyKey, never>; Returns: Json }
      anunciar_poke: {
        Args: {
          p_apenas_oferta: boolean
          p_currency: string
          p_poke_id: string
          p_price: number
        }
        Returns: Json
      }
      aplicar_resultado_pvp: {
        Args: {
          p_divisao_anfitriao: string
          p_divisao_convidado: string
          p_eventos: Json
          p_mmr_anfitriao: number
          p_mmr_convidado: number
          p_pdl_anfitriao: number
          p_pdl_convidado: number
          p_pdl_delta_anfitriao: number
          p_pdl_delta_convidado: number
          p_sessao_id: string
          p_vencedor_id: string
        }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aprender_talento: { Args: { p_talento: string }; Returns: Json }
      atacar_ranqueado: {
        Args: Record<PropertyKey, never>
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ativar_bonus_retorno: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      ativar_preset_pvp: {
        Args: { p_posicao: number; p_tipo: string }
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      avaliar_conquistas: { Args: { p_user: string }; Returns: string[] }
      bloquear_jogador: { Args: { p_alvo_id: string }; Returns: Json }
      bloqueio_entre: { Args: { p_a: string; p_b: string }; Returns: boolean }
      cancelar_anuncio: { Args: { p_anuncio_id: string }; Returns: Json }
      cancelar_oferta: { Args: { p_oferta_id: string }; Returns: Json }
      cancelar_ordem_mercado: { Args: { p_ordem_id: string }; Returns: Json }
      cartao_pvp: { Args: { p_user: string }; Returns: Json }
      chocar_ovo: { Args: { p_ovo: string }; Returns: Json }
      coletar_anexo_correio: { Args: { p_mensagem_id: string }; Returns: Json }
      coletar_diario: { Args: { p_item: string }; Returns: Json }
      coletar_premio_de_progresso: {
        Args: { p_chave: string; p_escolha?: string }
        Returns: Json
      }
      colunas_diferentes: {
        Args: { p_base: Json; p_linha: Json }
        Returns: Json
      }
      comprar_anuncio: { Args: { p_anuncio_id: string }; Returns: Json }
      comprar_item: {
        Args: { p_item_id: string; p_qtd?: number }
        Returns: Json
      }
      concessao_inicial_de_itens: {
        Args: Record<PropertyKey, never>
        Returns: {
          item_id: string
          quantity: number
        }[]
      }
      concluir_demo: { Args: { p_payload: Json }; Returns: Json }
      configurar_auto: { Args: { p_patch: Json }; Returns: Json }
      configurar_profissao: {
        Args: { p_chave: string; p_valor: Json }
        Returns: Json
      }
      confirmar_troca: {
        Args: { p_sessao_id: string; p_versao: number }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      conquista_alvo: { Args: { p_regra: Json }; Returns: number }
      conquista_valor: {
        Args: { p_regra: Json; p_user: string }
        Returns: number
      }
      conversas: { Args: Record<PropertyKey, never>; Returns: Json }
      convite_de_retorno: { Args: Record<PropertyKey, never>; Returns: Json }
      creditar_drop_tm: {
        Args: {
          p_item_id: string
          p_origem: string
          p_qtd: number
          p_user_id: string
        }
        Returns: undefined
      }
      criar_leilao: {
        Args: {
          p_currency: string
          p_horas: number
          p_incremento_minimo: number
          p_lance_minimo: number
          p_poke_id: string
        }
        Returns: Json
      }
      criar_ordem_mercado: {
        Args: {
          p_item_id: string
          p_quantity: number
          p_side: string
          p_unit_price: number
        }
        Returns: Json
      }
      curar_equipe: { Args: Record<PropertyKey, never>; Returns: Json }
      dar_lance: {
        Args: { p_anuncio_id: string; p_valor: number }
        Returns: Json
      }
      definir_ativo: { Args: { p_poke_id: string }; Returns: Json }
      definir_avatar: { Args: { p_avatar: string }; Returns: Json }
      definir_defesa_do_ginasio: {
        Args: { p_ginasio: string; p_slots: Json }
        Returns: Json
      }
      definir_golpes_ativos: {
        Args: { p_ability_ids: string[]; p_poke_id: string }
        Returns: Json
      }
      definir_nome_do_treinador: { Args: { p_nome: string }; Returns: Json }
      definir_skin_treinador: { Args: { p_skin: string }; Returns: Json }
      definir_titulo: { Args: { p_conquista: string }; Returns: Json }
      definir_vitrine: { Args: { p_conquistas: string[] }; Returns: Json }
      desafiar_ginasio: {
        Args: {
          p_ginasio: string
          p_slots?: Json
          p_taxa?: number
          p_tipo: string
        }
        Returns: Json
      }
      desbloquear_hunt: { Args: { p_map_id: string }; Returns: Json }
      desbloquear_jogador: { Args: { p_alvo_id: string }; Returns: Json }
      desconfirmar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      encerrar_leiloes_vencidos: { Args: { p_limite?: number }; Returns: Json }
      encerrar_pvp: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      encerrar_troca: {
        Args: { p_motivo?: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensinar_tm: {
        Args: { p_item_id: string; p_poke_id: string }
        Returns: Json
      }
      entrar_no_flush: {
        Args: {
          p_agora: string
          p_aparelho?: string
          p_max_s: number
          p_min_s: number
          p_user: string
        }
        Returns: Json
      }
      entrar_no_flush_com_base: {
        Args: {
          p_agora: string
          p_aparelho: string
          p_base: Json
          p_max_s: number
          p_min_s: number
          p_user: string
        }
        Returns: Json
      }
      enviar_mensagem: {
        Args: {
          p_anexos?: Json
          p_anuncio_id?: string
          p_corpo: string
          p_para_id?: string
          p_para_nick?: string
        }
        Returns: Json
      }
      enviar_sugestao: { Args: { p_texto: string }; Returns: undefined }
      equipar_moldura_pvp: { Args: { p_moldura: string }; Returns: string }
      escolher_starter: { Args: { p_species_id: string }; Returns: Json }
      esta_online: { Args: { p_user_id: string }; Returns: boolean }
      evoluir_poke:
        | { Args: { p_poke_id: string }; Returns: Json }
        | { Args: { p_alvo?: string; p_poke_id: string }; Returns: Json }
      excluir_conversa: { Args: { p_contato_id: string }; Returns: Json }
      excluir_correio: { Args: { p_mensagem_id: string }; Returns: Json }
      expirar_trocas: { Args: Record<PropertyKey, never>; Returns: number }
      faixa_de_iv: { Args: { p: number }; Returns: string }
      fechar_janela_do_flush: {
        Args: {
          p_abates_ovos: number
          p_contadores: Json
          p_sessao: Json
          p_user: string
        }
        Returns: string[]
      }
      fechar_sessoes_inativas: { Args: { p_limite?: string }; Returns: number }
      ginasios_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      gravar_e_fechar_janela: {
        Args: {
          p_abates_ovos: number
          p_contadores: Json
          p_hall?: string
          p_ops: Json
          p_patch: Json
          p_sessao: Json
          p_updated_at_esperado: string
          p_user: string
        }
        Returns: Json
      }
      gravar_estado_completo: {
        Args: {
          p_ops: Json
          p_patch: Json
          p_updated_at_esperado: string
          p_user: string
        }
        Returns: Json
      }
      gravar_flush_de_sessao: {
        Args: {
          p_ciclos: number
          p_poke_uid: string
          p_protetor: Json
          p_rng_draws: number
          p_rng_state: number
          p_sala_abates: number
          p_sala_chave: string
          p_sala_indice: number
          p_sequence_cleared: boolean
          p_sequence_hp: number
          p_sequence_index: number
          p_session_id: string
          p_simulated_seconds: number
        }
        Returns: undefined
      }
      gravar_progresso: {
        Args: {
          p_patch: Json
          p_updated_at_esperado: string
          p_user_id: string
        }
        Returns: Json
      }
      historico_do_ginasio: { Args: { p_ginasio: string }; Returns: Json }
      hunts_iniciais: { Args: Record<PropertyKey, never>; Returns: string[] }
      id_por_nome_de_treinador: { Args: { nome: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      ler_snapshot_do_flush: {
        Args: {
          p_com_bag: boolean
          p_com_dex: boolean
          p_com_missoes: boolean
          p_reivindicar: boolean
          p_user: string
        }
        Returns: Json
      }
      marcar_conversa_lida: { Args: { p_contato_id: string }; Returns: Json }
      marcar_correio_lido: { Args: { p_mensagem_id: string }; Returns: Json }
      marcar_origem: {
        Args: {
          p_aparelho: string
          p_modo: string
          p_origem: string
          p_passo: string
        }
        Returns: undefined
      }
      marcar_passo_da_demo: { Args: { p_passo: string }; Returns: undefined }
      marcar_presenca: { Args: Record<PropertyKey, never>; Returns: undefined }
      meu_perfil: { Args: Record<PropertyKey, never>; Returns: Json }
      meu_rank_pvp: {
        Args: Record<PropertyKey, never>
        Returns: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        SetofOptions: {
          from: "*"
          to: "pvp_rank"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      meus_presets_pvp: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      minha_temporada_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      minha_troca: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_conquistas: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_missoes_especialidade: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      minhas_pendencias: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_profissoes: { Args: Record<PropertyKey, never>; Returns: Json }
      mover_ovo: {
        Args: { p_ovo: string; p_para_equipe: boolean }
        Returns: Json
      }
      mural_das_dicas: { Args: Record<PropertyKey, never>; Returns: Json }
      mural_de_contratos: { Args: { p_uso?: boolean }; Returns: Json }
      mural_de_lideres: { Args: Record<PropertyKey, never>; Returns: Json }
      nome_de_treinador_disponivel: { Args: { nome: string }; Returns: boolean }
      ofertar_no_anuncio: {
        Args: { p_anuncio_id: string; p_valor: number }
        Returns: Json
      }
      pedir_amizade: { Args: { p_nick: string }; Returns: Json }
      perfil_publico: { Args: { p_user_id: string }; Returns: Json }
      poke_satisfaz: {
        Args: {
          p_filtro: Json
          p_ivs: number[]
          p_level: number
          p_nature: string
          p_rarity: string
          p_shiny: boolean
          p_species: string
          p_trait: string
        }
        Returns: boolean
      }
      por_item_na_mesa: {
        Args: { p_item_id: string; p_quantidade: number; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      por_na_equipe: { Args: { p_poke_id: string }; Returns: Json }
      por_poke_na_mesa: {
        Args: { p_poke_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      preco_de_referencia: {
        Args: { p_chaves: string[] }
        Returns: {
          a_partir_de: number
          anuncios: number
          chave: string
          currency: string
          mediana_7d: number
          vendas_7d: number
        }[]
      }
      premios_de_progresso: { Args: Record<PropertyKey, never>; Returns: Json }
      purgar_sala_protetor: { Args: { p_limite?: string }; Returns: number }
      pvp_garantir_presets: { Args: { p_user: string }; Returns: undefined }
      pvp_garantir_rank: {
        Args: { p_user: string }
        Returns: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        SetofOptions: {
          from: "*"
          to: "pvp_rank"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pvp_preset_pronto_ranqueado: {
        Args: { p_tipo: string; p_user: string }
        Returns: boolean
      }
      pvp_proximo_reset: { Args: { p_ref?: string }; Returns: string }
      pvp_snapshot_pokemon: {
        Args: { p_pokemon_ids: string[]; p_user: string }
        Returns: Json
      }
      pvp_snapshot_preset: {
        Args: { p_tipo: string; p_user: string }
        Returns: Json
      }
      pvp_snapshot_time: { Args: { p_user: string }; Returns: Json }
      pvp_validar_poke: {
        Args: { p_eu: string; p_poke: Json; p_pokemon_id: string }
        Returns: undefined
      }
      ranking_conquistas: {
        Args: { p_limite?: number }
        Returns: {
          feitas: number
          lendas: number
          platinado: boolean
          pontos: number
          titulo: string
          trainer_name: string
          user_id: string
        }[]
      }
      raridade_das_conquistas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      receber_presente_de_ano_novo: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recusar_ofertas_pendentes: {
        Args: { p_anuncio_id: string; p_exceto?: string; p_motivo: string }
        Returns: number
      }
      refresh_mural: { Args: { p_uso?: boolean }; Returns: Json }
      registrar_conquistas_do_flush: {
        Args: { p_contadores: Json; p_user: string }
        Returns: string[]
      }
      registrar_evento_auditoria: {
        Args: {
          p_contexto?: Json
          p_mensagem: string
          p_nivel?: string
          p_rota: string
        }
        Returns: undefined
      }
      registrar_origem_da_sessao: {
        Args: { p_aparelho: string; p_modo: string; p_origem: string }
        Returns: undefined
      }
      registrar_primeira_sessao: {
        Args: { p_marcos: string[]; p_segundos: number; p_tela: string }
        Returns: undefined
      }
      registrar_resultado_pvp: {
        Args: { p_sessao_id: string; p_vencedor_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reiniciar_jogo: { Args: Record<PropertyKey, never>; Returns: undefined }
      reivindicar_contrato: { Args: { p_slot: number }; Returns: Json }
      reivindicar_missao: {
        Args: { p_species_id: string; p_tipo: string }
        Returns: Json
      }
      reivindicar_niveis_de_treinador: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      reivindicar_objetivo: { Args: { p_objetivo: string }; Returns: Json }
      reivindicar_passo: { Args: { p_passo: string }; Returns: Json }
      remover_amizade: { Args: { p_amigo_id: string }; Returns: Json }
      reordenar_equipe: { Args: { p_ordem: string[] }; Returns: Json }
      reservar_anuncio: {
        Args: { p_anuncio_id: string; p_para_id?: string; p_price?: number }
        Returns: Json
      }
      resetar_profissao: { Args: { p_arvore: string }; Returns: Json }
      resolver_ivs: {
        Args: { p_aceitar: boolean; p_poke_id: string }
        Returns: Json
      }
      responder_oferta: {
        Args: { p_aceitar: boolean; p_oferta_id: string }
        Returns: Json
      }
      responder_pedido_amizade: {
        Args: { p_aceitar: boolean; p_mensagem_id: string }
        Returns: Json
      }
      salvar_preset_pvp: {
        Args: {
          p_nome: string
          p_posicao: number
          p_slots: Json
          p_tipo: string
        }
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      segurar_item: {
        Args: { p_item_id?: string; p_poke_id: string }
        Returns: Json
      }
      somar_contadores: {
        Args: { p_deltas: Json; p_user: string }
        Returns: undefined
      }
      sortear_ivs: { Args: { p_poke_id: string }; Returns: Json }
      subir_nivel_especialidade: {
        Args: { p_tipo: string; p_trilha: string }
        Returns: Json
      }
      taxa_de_venda: {
        Args: { p_currency: string; p_valor: number }
        Returns: number
      }
      taxa_do_mercado: { Args: Record<PropertyKey, never>; Returns: Json }
      tem_outra_sessao_de_auth_ativa: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tem_outro_aparelho_online: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tirar_da_equipe: { Args: { p_poke_id: string }; Returns: Json }
      tirar_item_da_mesa: {
        Args: { p_item_id: string; p_quantidade: number; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tirar_poke_da_mesa: {
        Args: { p_poke_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      top_da_liga_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      trocar_contrato_de_uso: { Args: { p_slot: number }; Returns: Json }
      trocar_natureza: {
        Args: { p_custo: number; p_natureza: string; p_poke_id: string }
        Returns: Json
      }
      usar_item: { Args: { p_item_id: string }; Returns: Json }
      vender_item: {
        Args: { p_item_id: string; p_qtd?: number }
        Returns: Json
      }
      vender_poke: { Args: { p_poke_id: string }; Returns: Json }
      vender_pokes: { Args: { p_poke_ids: string[] }; Returns: Json }
      vender_todos_itens: { Args: Record<PropertyKey, never>; Returns: Json }
      virar_temporada_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      vitrine_de_pokes: {
        Args: {
          p_especies?: string[]
          p_iv_min?: number
          p_moedas?: string[]
          p_nivel_min?: number
          p_ordem?: string
          p_pagina?: number
          p_por_pagina?: number
          p_raridades?: string[]
          p_shiny?: boolean
          p_so_lance?: boolean
          p_termo?: string
        }
        Returns: {
          a_partir_de: number
          anuncios: number
          currency: string
          is_shiny: boolean
          iv_faixa: string
          maior_iv: number
          maior_nivel: number
          menor_nivel: number
          raridades: string[]
          recente: string
          species_id: string
          total: number
        }[]
      }
      wipe_inventario_e_economia: {
        Args: Record<PropertyKey, never>
        Returns: {
          jogadores_afetados: number
          linhas_de_item_apagadas: number
        }[]
      }
      wipe_mundo_social: {
        Args: Record<PropertyKey, never>
        Returns: {
          amizades: number
          anuncios: number
          chat: number
          entregas: number
          mensagens: number
          negocios: number
          ordens: number
        }[]
      }
      wipe_todos_os_saves: {
        Args: Record<PropertyKey, never>
        Returns: {
          jogadores_resetados: number
          pokes_apagados: number
          sessoes_fechadas: number
        }[]
      }
    }
    Enums: {
      admin_role: "support" | "owner"
      day_period: "morn" | "day" | "nite"
      element_type:
        | "NORMAL"
        | "FIRE"
        | "WATER"
        | "ELECTRIC"
        | "GRASS"
        | "ICE"
        | "FIGHTING"
        | "POISON"
        | "GROUND"
        | "FLYING"
        | "PSYCHIC"
        | "BUG"
        | "ROCK"
        | "GHOST"
        | "DRAGON"
        | "DARK"
        | "STEEL"
        | "FAIRY"
      item_kind:
        | "ball"
        | "potion"
        | "revive"
        | "rod"
        | "stone"
        | "status_heal"
        | "tm"
        | "held"
        | "evento"
      map_continent: "johto" | "kanto"
      move_category: "physical" | "special"
      move_target: "single" | "aoe"
      pokemon_location: "team" | "bag" | "market" | "troca"
      rarity_tier:
        | "comum"
        | "incomum"
        | "raro"
        | "ultra"
        | "legendary"
        | "mythic"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      acesso_origem: {
        Row: {
          aparelho: string
          dia: string
          modo: string
          origem: string
          passo: string
          total: number
        }
        ComputedFields: never
        Insert: {
          aparelho: string
          dia?: string
          modo: string
          origem: string
          passo: string
          total?: number
        }
        Update: {
          aparelho?: string
          dia?: string
          modo?: string
          origem?: string
          passo?: string
          total?: number
        }
        Relationships: []
      }
      admin_actions: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "admins"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admins: {
        Row: {
          granted_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["admin_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          contexto: NonNullable<Json>
          criado_em: string
          fonte: string
          id: string
          mensagem: string
          nivel: string
          ocorrido_em: string
          rota: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          contexto?: NonNullable<Json>
          criado_em?: string
          fonte: string
          id?: string
          mensagem: string
          nivel?: string
          ocorrido_em?: string
          rota?: string | null
          user_id?: string | null
        }
        Update: {
          contexto?: NonNullable<Json>
          criado_em?: string
          fonte?: string
          id?: string
          mensagem?: string
          nivel?: string
          ocorrido_em?: string
          rota?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      audit_logs_cursor: {
        Row: {
          id: string
          processando_desde: string | null
          ultimo_processado: string
        }
        ComputedFields: never
        Insert: {
          id: string
          processando_desde?: string | null
          ultimo_processado: string
        }
        Update: {
          id?: string
          processando_desde?: string | null
          ultimo_processado?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          bloqueado_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bloqueado_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          bloqueado_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          anexos: NonNullable<Json>
          body: string
          canal: string
          created_at: string
          id: string
          trainer_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anexos?: NonNullable<Json>
          body: string
          canal?: string
          created_at?: string
          id?: string
          trainer_name: string
          user_id: string
        }
        Update: {
          anexos?: NonNullable<Json>
          body?: string
          canal?: string
          created_at?: string
          id?: string
          trainer_name?: string
          user_id?: string
        }
        Relationships: []
      }
      conquista_catalogo: {
        Row: {
          categoria: string
          id: string
          nivel: string
          ordem: number
          pontos: number
          regra: NonNullable<Json>
          secreta: boolean
        }
        ComputedFields: never
        Insert: {
          categoria: string
          id: string
          nivel: string
          ordem: number
          pontos: number
          regra: NonNullable<Json>
          secreta?: boolean
        }
        Update: {
          categoria?: string
          id?: string
          nivel?: string
          ordem?: number
          pontos?: number
          regra?: NonNullable<Json>
          secreta?: boolean
        }
        Relationships: []
      }
      creditos_tm: {
        Row: {
          item_id: string
          origem: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          origem: string
          user_id: string
        }
        Update: {
          item_id?: string
          origem?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creditos_tm_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "maquinas"
            referencedColumns: ["item_id"]
          },
          {
            foreignKeyName: "creditos_tm_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "creditos_tm_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      demo_funil: {
        Row: {
          dia: string
          passo: string
          total: number
        }
        ComputedFields: never
        Insert: {
          dia?: string
          passo: string
          total?: number
        }
        Update: {
          dia?: string
          passo?: string
          total?: number
        }
        Relationships: []
      }
      encounter_slot_rates: {
        Row: {
          percent: number
          slot: number
          slot_count: number
        }
        ComputedFields: never
        Insert: {
          percent: number
          slot: number
          slot_count: number
        }
        Update: {
          percent?: number
          slot?: number
          slot_count?: number
        }
        Relationships: []
      }
      especialidade_missao: {
        Row: {
          nivel: number
          requisitos: NonNullable<Json>
          tipo: string
          trilha: string
        }
        ComputedFields: never
        Insert: {
          nivel: number
          requisitos: NonNullable<Json>
          tipo: string
          trilha: string
        }
        Update: {
          nivel?: number
          requisitos?: NonNullable<Json>
          tipo?: string
          trilha?: string
        }
        Relationships: []
      }
      especie_traco_oculto: {
        Row: {
          species_id: string
          trait: string
        }
        ComputedFields: never
        Insert: {
          species_id: string
          trait: string
        }
        Update: {
          species_id?: string
          trait?: string
        }
        Relationships: []
      }
      fishing_encounters: {
        Row: {
          cumulative_threshold_percent: number
          fishing_group: string
          level: number
          rod_item_id: string
          slot: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          cumulative_threshold_percent: number
          fishing_group: string
          level: number
          rod_item_id: string
          slot: number
          species_id: string
        }
        Update: {
          cumulative_threshold_percent?: number
          fishing_group?: string
          level?: number
          rod_item_id?: string
          slot?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fishing_encounters_rod_item_id_fkey"
            columns: ["rod_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fishing_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      formulas: {
        Row: {
          description: string | null
          expression: string
          key: string
          sort_order: number
          variables: string[]
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          expression: string
          key: string
          sort_order?: number
          variables?: string[]
        }
        Update: {
          description?: string | null
          expression?: string
          key?: string
          sort_order?: number
          variables?: string[]
        }
        Relationships: []
      }
      friendships: {
        Row: {
          amigo_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amigo_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          amigo_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      game_sessions: {
        Row: {
          ciclos: number
          closed_at: string | null
          farm_offline_em: string | null
          flushing_since: string | null
          id: string
          last_flush_at: string
          map_id: string
          poke_uid: string
          rng_draws: number
          rng_state: number
          sala_abates: number
          sala_chave: string | null
          sala_indice: number
          seed: number
          sequence_cleared: boolean
          sequence_hp: number | null
          sequence_index: number
          simulated_seconds: number
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ciclos?: number
          closed_at?: string | null
          farm_offline_em?: string | null
          flushing_since?: string | null
          id?: string
          last_flush_at?: string
          map_id: string
          poke_uid: string
          rng_draws?: number
          rng_state: number
          sala_abates?: number
          sala_chave?: string | null
          sala_indice?: number
          seed: number
          sequence_cleared?: boolean
          sequence_hp?: number | null
          sequence_index?: number
          simulated_seconds?: number
          started_at?: string
          user_id: string
        }
        Update: {
          ciclos?: number
          closed_at?: string | null
          farm_offline_em?: string | null
          flushing_since?: string | null
          id?: string
          last_flush_at?: string
          map_id?: string
          poke_uid?: string
          rng_draws?: number
          rng_state?: number
          sala_abates?: number
          sala_chave?: string | null
          sala_indice?: number
          seed?: number
          sequence_cleared?: boolean
          sequence_hp?: number | null
          sequence_index?: number
          simulated_seconds?: number
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_sessions_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_sessions_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      ginasio: {
        Row: {
          faixa: number
          id: string
          taxa: number
          taxa_destronar: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          faixa: number
          id: string
          taxa: number
          taxa_destronar: number
          tipo: string
        }
        Update: {
          faixa?: number
          id?: string
          taxa?: number
          taxa_destronar?: number
          tipo?: string
        }
        Relationships: []
      }
      ginasio_desafio: {
        Row: {
          criado_em: string
          desafiante_nome: string
          dia: string
          equipe_desafiante: NonNullable<Json>
          equipe_lider: NonNullable<Json>
          estado: string
          ginasio_id: string
          id: string
          lider_id: string | null
          lider_nome: string
          resolvido_em: string | null
          taxa: number
          ticks: number | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          desafiante_nome: string
          dia: string
          equipe_desafiante: NonNullable<Json>
          equipe_lider: NonNullable<Json>
          estado?: string
          ginasio_id: string
          id?: string
          lider_id?: string | null
          lider_nome: string
          resolvido_em?: string | null
          taxa: number
          ticks?: number | null
          tipo: string
          user_id: string
        }
        Update: {
          criado_em?: string
          desafiante_nome?: string
          dia?: string
          equipe_desafiante?: NonNullable<Json>
          equipe_lider?: NonNullable<Json>
          estado?: string
          ginasio_id?: string
          id?: string
          lider_id?: string | null
          lider_nome?: string
          resolvido_em?: string | null
          taxa?: number
          ticks?: number | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ginasio_desafio_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: false
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ginasio_desafio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_desafio_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ginasio_lider: {
        Row: {
          candidato_em: string | null
          candidato_equipe: Json | null
          candidato_id: string | null
          candidato_nome: string | null
          candidato_ticks: number | null
          defesa: Json | null
          equipe: NonNullable<Json>
          ganhos_mandato: number
          ginasio_id: string
          lider_id: string | null
          lider_nome: string
          mandato_ate: string
        }
        ComputedFields: never
        Insert: {
          candidato_em?: string | null
          candidato_equipe?: Json | null
          candidato_id?: string | null
          candidato_nome?: string | null
          candidato_ticks?: number | null
          defesa?: Json | null
          equipe: NonNullable<Json>
          ganhos_mandato?: number
          ginasio_id: string
          lider_id?: string | null
          lider_nome: string
          mandato_ate: string
        }
        Update: {
          candidato_em?: string | null
          candidato_equipe?: Json | null
          candidato_id?: string | null
          candidato_nome?: string | null
          candidato_ticks?: number | null
          defesa?: Json | null
          equipe?: NonNullable<Json>
          ganhos_mandato?: number
          ginasio_id?: string
          lider_id?: string | null
          lider_nome?: string
          mandato_ate?: string
        }
        Relationships: [
          {
            foreignKeyName: "ginasio_lider_candidato_id_fkey"
            columns: ["candidato_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_candidato_id_fkey"
            columns: ["candidato_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: true
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ginasio_lider_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ginasio_lider_lider_id_fkey"
            columns: ["lider_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      hall_da_fama: {
        Row: {
          conquista: string
          conquistado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conquista: string
          conquistado_em?: string
          user_id: string
        }
        Update: {
          conquista?: string
          conquistado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hall_da_fama_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "hall_da_fama_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      items: {
        Row: {
          buy_price: number | null
          buy_price_atual: number | null
          capture_rate: number | null
          description: string | null
          heal_amount: number | null
          heals_full: boolean
          heals_status: string[] | null
          id: string
          kind: Database["public"]["Enums"]["item_kind"]
          name: string
          revive_hp_percent: number | null
          sell_price: number | null
          sort_order: number
          stone_type: Database["public"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          buy_price?: number | null
          buy_price_atual?: never
          capture_rate?: number | null
          description?: string | null
          heal_amount?: number | null
          heals_full?: boolean
          heals_status?: string[] | null
          id: string
          kind: Database["public"]["Enums"]["item_kind"]
          name: string
          revive_hp_percent?: number | null
          sell_price?: never
          sort_order?: number
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Update: {
          buy_price?: number | null
          buy_price_atual?: never
          capture_rate?: number | null
          description?: string | null
          heal_amount?: number | null
          heals_full?: boolean
          heals_status?: string[] | null
          id?: string
          kind?: Database["public"]["Enums"]["item_kind"]
          name?: string
          revive_hp_percent?: number | null
          sell_price?: never
          sort_order?: number
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Relationships: []
      }
      iv_sorteio_pendente: {
        Row: {
          created_at: string
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          poke_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          poke_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          poke_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "iv_sorteio_pendente_poke_id_fkey"
            columns: ["poke_id"]
            isOneToOne: true
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_poke_id_fkey"
            columns: ["poke_id"]
            isOneToOne: true
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "iv_sorteio_pendente_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      location_encounters: {
        Row: {
          level: number
          location_id: string
          period: Database["public"]["Enums"]["day_period"]
          slot: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          level: number
          location_id: string
          period: Database["public"]["Enums"]["day_period"]
          slot: number
          species_id: string
        }
        Update: {
          level?: number
          location_id?: string
          period?: Database["public"]["Enums"]["day_period"]
          slot?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_encounters_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          encounter_chance_day: number | null
          encounter_chance_morn: number | null
          encounter_chance_nite: number | null
          fishing_group: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          encounter_chance_day?: number | null
          encounter_chance_morn?: number | null
          encounter_chance_nite?: number | null
          fishing_group?: string | null
          id: string
          name: string
        }
        Update: {
          encounter_chance_day?: number | null
          encounter_chance_morn?: number | null
          encounter_chance_nite?: number | null
          fishing_group?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      mail_messages: {
        Row: {
          anexo_coletado_em: string | null
          anexo_itens: NonNullable<Json>
          anexo_poke: Json | null
          assunto: string | null
          contexto_anuncio: Json | null
          corpo: string
          created_at: string
          de_id: string | null
          de_nome: string
          estado: string
          excluido_destinatario_em: string | null
          excluido_remetente_em: string | null
          id: string
          para_id: string
          read_at: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          anexo_coletado_em?: string | null
          anexo_itens?: NonNullable<Json>
          anexo_poke?: Json | null
          assunto?: string | null
          contexto_anuncio?: Json | null
          corpo?: string
          created_at?: string
          de_id?: string | null
          de_nome: string
          estado?: string
          excluido_destinatario_em?: string | null
          excluido_remetente_em?: string | null
          id?: string
          para_id: string
          read_at?: string | null
          tipo: string
        }
        Update: {
          anexo_coletado_em?: string | null
          anexo_itens?: NonNullable<Json>
          anexo_poke?: Json | null
          assunto?: string | null
          contexto_anuncio?: Json | null
          corpo?: string
          created_at?: string
          de_id?: string | null
          de_nome?: string
          estado?: string
          excluido_destinatario_em?: string | null
          excluido_remetente_em?: string | null
          id?: string
          para_id?: string
          read_at?: string | null
          tipo?: string
        }
        Relationships: []
      }
      map_encounters: {
        Row: {
          map_id: string
          max_level: number
          min_level: number
          sort_order: number
          species_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          map_id: string
          max_level: number
          min_level: number
          sort_order?: number
          species_id: string
          weight: number
        }
        Update: {
          map_id?: string
          max_level?: number
          min_level?: number
          sort_order?: number
          species_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_encounters_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "maps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_encounters_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      maps: {
        Row: {
          bg_theme: string
          bounds_height: number
          bounds_width: number
          continent: Database["public"]["Enums"]["map_continent"]
          id: string
          max_level: number
          min_level: number
          name: string
          sort_order: number
          unlock_cost: number | null
        }
        ComputedFields: never
        Insert: {
          bg_theme: string
          bounds_height?: number
          bounds_width?: number
          continent: Database["public"]["Enums"]["map_continent"]
          id: string
          max_level: number
          min_level: number
          name: string
          sort_order?: number
          unlock_cost?: number | null
        }
        Update: {
          bg_theme?: string
          bounds_height?: number
          bounds_width?: number
          continent?: Database["public"]["Enums"]["map_continent"]
          id?: string
          max_level?: number
          min_level?: number
          name?: string
          sort_order?: number
          unlock_cost?: number | null
        }
        Relationships: []
      }
      maquinas: {
        Row: {
          especies: string[]
          golpe: string
          item_id: string
        }
        ComputedFields: never
        Insert: {
          especies: string[]
          golpe: string
          item_id: string
        }
        Update: {
          especies?: string[]
          golpe?: string
          item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinas_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      market_deliveries: {
        Row: {
          claimed_at: string | null
          created_at: string
          diamonds: number
          gold: number
          id: string
          item_id: string | null
          motivo: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          diamonds?: number
          gold?: number
          id?: string
          item_id?: string | null
          motivo: string
          quantity?: number
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          diamonds?: number
          gold?: number
          id?: string
          item_id?: string | null
          motivo?: string
          quantity?: number
          user_id?: string
        }
        Relationships: []
      }
      market_listings: {
        Row: {
          apenas_oferta: boolean
          buyer_id: string | null
          created_at: string
          currency: string
          expira_em: string | null
          id: string
          incremento_minimo: number | null
          is_shiny: boolean
          iv_percent: number
          lance_minimo: number | null
          level: number
          modo: string
          poke_uid: string | null
          price: number | null
          rarity: Database["public"]["Enums"]["rarity_tier"]
          reservado_para: string | null
          seller_id: string
          sold_at: string | null
          species_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          apenas_oferta?: boolean
          buyer_id?: string | null
          created_at?: string
          currency: string
          expira_em?: string | null
          id?: string
          incremento_minimo?: number | null
          is_shiny?: boolean
          iv_percent?: number
          lance_minimo?: number | null
          level: number
          modo?: string
          poke_uid?: string | null
          price?: number | null
          rarity: Database["public"]["Enums"]["rarity_tier"]
          reservado_para?: string | null
          seller_id: string
          sold_at?: string | null
          species_id: string
          status?: string
        }
        Update: {
          apenas_oferta?: boolean
          buyer_id?: string | null
          created_at?: string
          currency?: string
          expira_em?: string | null
          id?: string
          incremento_minimo?: number | null
          is_shiny?: boolean
          iv_percent?: number
          lance_minimo?: number | null
          level?: number
          modo?: string
          poke_uid?: string | null
          price?: number | null
          rarity?: Database["public"]["Enums"]["rarity_tier"]
          reservado_para?: string | null
          seller_id?: string
          sold_at?: string | null
          species_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      market_offers: {
        Row: {
          buyer_id: string
          created_at: string
          currency: string
          id: string
          listing_id: string
          resolved_at: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          created_at?: string
          currency: string
          id?: string
          listing_id: string
          resolved_at?: string | null
          status?: string
          valor: number
        }
        Update: {
          buyer_id?: string
          created_at?: string
          currency?: string
          id?: string
          listing_id?: string
          resolved_at?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "market_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "mercado_anuncios_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      market_orders: {
        Row: {
          closed_at: string | null
          created_at: string
          gold_retido: number
          id: string
          item_id: string
          quantity: number
          remaining: number
          side: string
          status: string
          unit_price: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          gold_retido?: number
          id?: string
          item_id: string
          quantity: number
          remaining: number
          side: string
          status?: string
          unit_price: number
          user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          gold_retido?: number
          id?: string
          item_id?: string
          quantity?: number
          remaining?: number
          side?: string
          status?: string
          unit_price?: number
          user_id?: string
        }
        Relationships: []
      }
      market_trades: {
        Row: {
          buyer_id: string | null
          created_at: string
          currency: string
          id: string
          is_shiny: boolean | null
          item_id: string | null
          iv_faixa: string | null
          kind: string
          quantity: number
          seller_id: string | null
          species_id: string | null
          taxa: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_faixa?: string | null
          kind: string
          quantity?: number
          seller_id?: string | null
          species_id?: string | null
          taxa?: number
          unit_price: number
        }
        Update: {
          buyer_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_faixa?: string | null
          kind?: string
          quantity?: number
          seller_id?: string | null
          species_id?: string | null
          taxa?: number
          unit_price?: number
        }
        Relationships: []
      }
      missao_cadeia: {
        Row: {
          alvo: number
          eh_ultima: boolean
          posicao: number
          recompensa: number
          species_id: string
          tipo: Database["public"]["Enums"]["element_type"]
        }
        ComputedFields: never
        Insert: {
          alvo: number
          eh_ultima: boolean
          posicao: number
          recompensa: number
          species_id: string
          tipo: Database["public"]["Enums"]["element_type"]
        }
        Update: {
          alvo?: number
          eh_ultima?: boolean
          posicao?: number
          recompensa?: number
          species_id?: string
          tipo?: Database["public"]["Enums"]["element_type"]
        }
        Relationships: []
      }
      moves: {
        Row: {
          accuracy: number
          always_hits: boolean
          aoe_radius: number | null
          category: Database["public"]["Enums"]["move_category"]
          fixed_damage_mode: string | null
          id: string
          multi_hit: boolean
          name: string
          power: number
          pp: number
          priority: number
          recoil_fraction: number | null
          target: Database["public"]["Enums"]["move_target"]
          type: Database["public"]["Enums"]["element_type"]
        }
        ComputedFields: never
        Insert: {
          accuracy: number
          always_hits?: boolean
          aoe_radius?: number | null
          category: Database["public"]["Enums"]["move_category"]
          fixed_damage_mode?: string | null
          id: string
          multi_hit?: boolean
          name: string
          power: number
          pp: number
          priority?: number
          recoil_fraction?: number | null
          target?: Database["public"]["Enums"]["move_target"]
          type: Database["public"]["Enums"]["element_type"]
        }
        Update: {
          accuracy?: number
          always_hits?: boolean
          aoe_radius?: number | null
          category?: Database["public"]["Enums"]["move_category"]
          fixed_damage_mode?: string | null
          id?: string
          multi_hit?: boolean
          name?: string
          power?: number
          pp?: number
          priority?: number
          recoil_fraction?: number | null
          target?: Database["public"]["Enums"]["move_target"]
          type?: Database["public"]["Enums"]["element_type"]
        }
        Relationships: []
      }
      ovo_catalogo: {
        Row: {
          base_id: string
          bioma: string
          peso: number
          species_id: string
          trait_oculta: string | null
          traits: string[]
        }
        ComputedFields: never
        Insert: {
          base_id: string
          bioma: string
          peso: number
          species_id: string
          trait_oculta?: string | null
          traits?: string[]
        }
        Update: {
          base_id?: string
          bioma?: string
          peso?: number
          species_id?: string
          trait_oculta?: string | null
          traits?: string[]
        }
        Relationships: []
      }
      player_auto_catch_rules: {
        Row: {
          ball_item_id: string
          created_at: string
          id: string
          species_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ball_item_id: string
          created_at?: string
          id?: string
          species_id: string
          user_id: string
        }
        Update: {
          ball_item_id?: string
          created_at?: string
          id?: string
          species_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_auto_catch_rules_ball_item_id_fkey"
            columns: ["ball_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_auto_catch_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_conquista_avaliacao: {
        Row: {
          avaliado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avaliado_em?: string
          user_id: string
        }
        Update: {
          avaliado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_conquista_avaliacao_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_conquista_avaliacao_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_conquistas: {
        Row: {
          conquista_id: string
          conquistado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conquista_id: string
          conquistado_em?: string
          user_id: string
        }
        Update: {
          conquista_id?: string
          conquistado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_conquistas_conquista_id_fkey"
            columns: ["conquista_id"]
            isOneToOne: false
            referencedRelation: "conquista_catalogo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_conquistas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_conquistas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_contador: {
        Row: {
          chave: string
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          user_id: string
          valor?: number
        }
        Update: {
          chave?: string
          user_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_contador_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_contador_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_contratos: {
        Row: {
          alvo: number
          base: number
          base_id: string
          chave: string | null
          criado_em: string
          dia: string
          raridade: string
          reivindicado: boolean
          slot: number
          species_id: string
          tipo: string
          user_id: string
          uso: boolean
        }
        ComputedFields: never
        Insert: {
          alvo: number
          base?: number
          base_id: string
          chave?: string | null
          criado_em?: string
          dia: string
          raridade: string
          reivindicado?: boolean
          slot: number
          species_id: string
          tipo: string
          user_id: string
          uso?: boolean
        }
        Update: {
          alvo?: number
          base?: number
          base_id?: string
          chave?: string | null
          criado_em?: string
          dia?: string
          raridade?: string
          reivindicado?: boolean
          slot?: number
          species_id?: string
          tipo?: string
          user_id?: string
          uso?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "player_contratos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_contratos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_diario: {
        Row: {
          abates_base: number
          coletados: string[]
          dia: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          abates_base: number
          coletados?: string[]
          dia: string
          user_id: string
        }
        Update: {
          abates_base?: number
          coletados?: string[]
          dia?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_diario_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_diario_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_especialidades: {
        Row: {
          dano_nivel: number
          defesa_nivel: number
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dano_nivel?: number
          defesa_nivel?: number
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          dano_nivel?: number
          defesa_nivel?: number
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_especialidades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_especialidades_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_insignias: {
        Row: {
          ginasio_id: string
          obtida_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ginasio_id: string
          obtida_em?: string
          user_id: string
        }
        Update: {
          ginasio_id?: string
          obtida_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_insignias_ginasio_id_fkey"
            columns: ["ginasio_id"]
            isOneToOne: false
            referencedRelation: "ginasio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_insignias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_insignias_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_items: {
        Row: {
          item_id: string
          locked: boolean
          quantity: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          locked?: boolean
          quantity?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          item_id?: string
          locked?: boolean
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_missoes_reivindicadas: {
        Row: {
          claimed_at: string
          species_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          species_id: string
          tipo: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          species_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_missoes_reivindicadas_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_missoes_reivindicadas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_missoes_reivindicadas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_mural: {
        Row: {
          dia: string
          refreshes: number
          troca_de_uso: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          refreshes?: number
          troca_de_uso?: string | null
          user_id: string
        }
        Update: {
          dia?: string
          refreshes?: number
          troca_de_uso?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_mural_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_mural_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_ovos: {
        Row: {
          abates_restantes: number
          criado_em: string
          id: string
          na_equipe: boolean
          raridade: string
          shiny: boolean
          species_id: string
          user_id: string
          vinculado: boolean
        }
        ComputedFields: never
        Insert: {
          abates_restantes: number
          criado_em?: string
          id?: string
          na_equipe?: boolean
          raridade: string
          shiny?: boolean
          species_id: string
          user_id: string
          vinculado?: boolean
        }
        Update: {
          abates_restantes?: number
          criado_em?: string
          id?: string
          na_equipe?: boolean
          raridade?: string
          shiny?: boolean
          species_id?: string
          user_id?: string
          vinculado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "player_ovos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_ovos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      player_pokedex: {
        Row: {
          normal_kills: number
          shiny_kills: number
          species_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          normal_kills?: number
          shiny_kills?: number
          species_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          normal_kills?: number
          shiny_kills?: number
          species_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_pokedex_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_pokedex_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "player_pokedex_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      players: {
        Row: {
          active_team_index: number
          auto_catch_config: NonNullable<Json>
          auto_lure_config: NonNullable<Json>
          auto_pot_rules: NonNullable<Json>
          auto_sell_config: NonNullable<Json>
          auto_status_config: NonNullable<Json>
          auto_toggles: NonNullable<Json>
          avatar: string | null
          bioma_progress: NonNullable<Json>
          bonus_exp_ate: string | null
          created_at: string
          current_map_id: string | null
          diamonds: number
          gold: number
          perf_stats: NonNullable<Json>
          profissoes: NonNullable<Json>
          skin_treinador: string | null
          titulo: string | null
          trainer_exp: number
          trainer_level: number
          trainer_name: string
          unlocked_continents: string[]
          unlocked_maps: string[]
          updated_at: string
          user_id: string
          vitrine: string[]
        }
        ComputedFields: never
        Insert: {
          active_team_index?: number
          auto_catch_config?: NonNullable<Json>
          auto_lure_config?: NonNullable<Json>
          auto_pot_rules?: NonNullable<Json>
          auto_sell_config?: NonNullable<Json>
          auto_status_config?: NonNullable<Json>
          auto_toggles?: NonNullable<Json>
          avatar?: string | null
          bioma_progress?: NonNullable<Json>
          bonus_exp_ate?: string | null
          created_at?: string
          current_map_id?: string | null
          diamonds?: number
          gold?: number
          perf_stats?: NonNullable<Json>
          profissoes?: NonNullable<Json>
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number
          trainer_level?: number
          trainer_name?: string
          unlocked_continents?: string[]
          unlocked_maps?: string[]
          updated_at?: string
          user_id: string
          vitrine?: string[]
        }
        Update: {
          active_team_index?: number
          auto_catch_config?: NonNullable<Json>
          auto_lure_config?: NonNullable<Json>
          auto_pot_rules?: NonNullable<Json>
          auto_sell_config?: NonNullable<Json>
          auto_status_config?: NonNullable<Json>
          auto_toggles?: NonNullable<Json>
          avatar?: string | null
          bioma_progress?: NonNullable<Json>
          bonus_exp_ate?: string | null
          created_at?: string
          current_map_id?: string | null
          diamonds?: number
          gold?: number
          perf_stats?: NonNullable<Json>
          profissoes?: NonNullable<Json>
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number
          trainer_level?: number
          trainer_name?: string
          unlocked_continents?: string[]
          unlocked_maps?: string[]
          updated_at?: string
          user_id?: string
          vitrine?: string[]
        }
        Relationships: []
      }
      pokemon_instances: {
        Row: {
          active_abilities: string[] | null
          created_at: string
          disabled_abilities: NonNullable<Json>
          exp: number
          golpes_de_maquina: string[]
          hp: number
          id: string
          is_shiny: boolean
          item_segurado: string | null
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          location: Database["public"]["Enums"]["pokemon_location"]
          locked: boolean
          nature: string | null
          origem: string
          original_trainer: string | null
          rarity: Database["public"]["Enums"]["rarity_tier"]
          species_id: string
          stat_atk_esp: number
          stat_atk_fis: number
          stat_def: number
          stat_def_esp: number
          stat_hp: number
          stat_speed: number
          status: string | null
          status_turns: number | null
          team_slot: number | null
          trait: string | null
          unlocked_abilities: string[]
          updated_at: string
          user_id: string
          vinculado: boolean
        }
        ComputedFields: never
        Insert: {
          active_abilities?: string[] | null
          created_at?: string
          disabled_abilities?: NonNullable<Json>
          exp?: number
          golpes_de_maquina?: string[]
          hp: number
          id?: string
          is_shiny?: boolean
          item_segurado?: string | null
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level?: number
          location: Database["public"]["Enums"]["pokemon_location"]
          locked?: boolean
          nature?: string | null
          origem?: string
          original_trainer?: string | null
          rarity?: Database["public"]["Enums"]["rarity_tier"]
          species_id: string
          stat_atk_esp: number
          stat_atk_fis: number
          stat_def: number
          stat_def_esp: number
          stat_hp: number
          stat_speed: number
          status?: string | null
          status_turns?: number | null
          team_slot?: number | null
          trait?: string | null
          unlocked_abilities?: string[]
          updated_at?: string
          user_id: string
          vinculado?: boolean
        }
        Update: {
          active_abilities?: string[] | null
          created_at?: string
          disabled_abilities?: NonNullable<Json>
          exp?: number
          golpes_de_maquina?: string[]
          hp?: number
          id?: string
          is_shiny?: boolean
          item_segurado?: string | null
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          level?: number
          location?: Database["public"]["Enums"]["pokemon_location"]
          locked?: boolean
          nature?: string | null
          origem?: string
          original_trainer?: string | null
          rarity?: Database["public"]["Enums"]["rarity_tier"]
          species_id?: string
          stat_atk_esp?: number
          stat_atk_fis?: number
          stat_def?: number
          stat_def_esp?: number
          stat_hp?: number
          stat_speed?: number
          status?: string | null
          status_turns?: number | null
          team_slot?: number | null
          trait?: string | null
          unlocked_abilities?: string[]
          updated_at?: string
          user_id?: string
          vinculado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pokemon_instances_item_segurado_fkey"
            columns: ["item_segurado"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      presenca_de_aparelho: {
        Row: {
          session_id: string
          user_id: string
          visto_em: string
        }
        ComputedFields: never
        Insert: {
          session_id: string
          user_id: string
          visto_em?: string
        }
        Update: {
          session_id?: string
          user_id?: string
          visto_em?: string
        }
        Relationships: []
      }
      primeira_sessao: {
        Row: {
          aparelho: string | null
          atualizado_em: string
          marcos: NonNullable<Json>
          modo: string | null
          origem: string | null
          segundos: number
          ultima_tela: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aparelho?: string | null
          atualizado_em?: string
          marcos?: NonNullable<Json>
          modo?: string | null
          origem?: string | null
          segundos?: number
          ultima_tela: string
          user_id: string
        }
        Update: {
          aparelho?: string | null
          atualizado_em?: string
          marcos?: NonNullable<Json>
          modo?: string | null
          origem?: string | null
          segundos?: number
          ultima_tela?: string
          user_id?: string
        }
        Relationships: []
      }
      pvp_bots: {
        Row: {
          criado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_bots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_bots_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_historico: {
        Row: {
          anfitriao_id: string
          convidado_id: string
          encerrada_em: string
          id: string
          modo: string
          pdl_delta_anfitriao: number | null
          pdl_delta_convidado: number | null
          sessao_id: string
          vencedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          convidado_id: string
          encerrada_em?: string
          id?: string
          modo?: string
          pdl_delta_anfitriao?: number | null
          pdl_delta_convidado?: number | null
          sessao_id: string
          vencedor_id?: string | null
        }
        Update: {
          anfitriao_id?: string
          convidado_id?: string
          encerrada_em?: string
          id?: string
          modo?: string
          pdl_delta_anfitriao?: number | null
          pdl_delta_convidado?: number | null
          sessao_id?: string
          vencedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pvp_historico_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_historico_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_moldura: {
        Row: {
          moldura: string
          obtida_em: string
          temporada: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          moldura: string
          obtida_em?: string
          temporada: string
          user_id: string
        }
        Update: {
          moldura?: string
          obtida_em?: string
          temporada?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_moldura_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_moldura_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_preset: {
        Row: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          nome?: string
          posicao: number
          slots?: NonNullable<Json>
          tipo: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          nome?: string
          posicao?: number
          slots?: NonNullable<Json>
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_preset_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_preset_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_rank: {
        Row: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        ComputedFields: never
        Insert: {
          derrotas?: number
          divisao?: string
          mmr?: number
          moldura_equipada?: string | null
          partidas?: number
          partidas_hoje?: number
          pdl?: number
          reset_em?: string
          user_id: string
          vitorias?: number
        }
        Update: {
          derrotas?: number
          divisao?: string
          mmr?: number
          moldura_equipada?: string | null
          partidas?: number
          partidas_hoje?: number
          pdl?: number
          reset_em?: string
          user_id?: string
          vitorias?: number
        }
        Relationships: [
          {
            foreignKeyName: "pvp_rank_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_rank_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_sessao: {
        Row: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          anfitriao_poke?: Json | null
          anfitriao_pokemon_id?: string | null
          anfitriao_reporte?: string | null
          anfitriao_time?: Json | null
          convidado_id: string
          convidado_poke?: Json | null
          convidado_pokemon_id?: string | null
          convidado_reporte?: string | null
          convidado_time?: Json | null
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          modo?: string
          vencedor_id?: string | null
        }
        Update: {
          anfitriao_id?: string
          anfitriao_poke?: Json | null
          anfitriao_pokemon_id?: string | null
          anfitriao_reporte?: string | null
          anfitriao_time?: Json | null
          convidado_id?: string
          convidado_poke?: Json | null
          convidado_pokemon_id?: string | null
          convidado_reporte?: string | null
          convidado_time?: Json | null
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          modo?: string
          vencedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pvp_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_reporte_fkey"
            columns: ["anfitriao_reporte"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_anfitriao_reporte_fkey"
            columns: ["anfitriao_reporte"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_reporte_fkey"
            columns: ["convidado_reporte"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_convidado_reporte_fkey"
            columns: ["convidado_reporte"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_sessao_vencedor_id_fkey"
            columns: ["vencedor_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pvp_temporada_estado: {
        Row: {
          id: boolean
          temporada: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          temporada: string
        }
        Update: {
          id?: boolean
          temporada?: string
        }
        Relationships: []
      }
      pvp_temporada_pico: {
        Row: {
          melhor_indice: number
          temporada: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          melhor_indice?: number
          temporada: string
          user_id: string
        }
        Update: {
          melhor_indice?: number
          temporada?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pvp_temporada_pico_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pvp_temporada_pico_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      recados: {
        Row: {
          criado_em: string
          id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: string
          texto: string
        }
        Update: {
          criado_em?: string
          id?: string
          texto?: string
        }
        Relationships: []
      }
      recompensa_concedida: {
        Row: {
          chave: string
          concedido_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          concedido_em?: string
          user_id: string
        }
        Update: {
          chave?: string
          concedido_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recompensa_concedida_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "recompensa_concedida_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      reset_global: {
        Row: {
          id: boolean
          reset_em: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          reset_em: string
        }
        Update: {
          id?: boolean
          reset_em?: string
        }
        Relationships: []
      }
      retorno_contatos: {
        Row: {
          ativado_em: string | null
          enviado_em: string
          faixa: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativado_em?: string | null
          enviado_em?: string
          faixa: string
          user_id: string
        }
        Update: {
          ativado_em?: string | null
          enviado_em?: string
          faixa?: string
          user_id?: string
        }
        Relationships: []
      }
      retorno_saida: {
        Row: {
          saiu_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          saiu_em?: string
          user_id: string
        }
        Update: {
          saiu_em?: string
          user_id?: string
        }
        Relationships: []
      }
      sala_protetor: {
        Row: {
          encounter_id: string
          hp_atual: number
          is_shiny: boolean
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          nature: string | null
          rarity: string
          session_id: string
          species_id: string
          tipo: string
          trait: string | null
          uid: string
        }
        ComputedFields: never
        Insert: {
          encounter_id: string
          hp_atual: number
          is_shiny: boolean
          iv_atk_esp: number
          iv_atk_fis: number
          iv_def: number
          iv_def_esp: number
          iv_hp: number
          iv_speed: number
          level: number
          nature?: string | null
          rarity: string
          session_id: string
          species_id: string
          tipo: string
          trait?: string | null
          uid: string
        }
        Update: {
          encounter_id?: string
          hp_atual?: number
          is_shiny?: boolean
          iv_atk_esp?: number
          iv_atk_fis?: number
          iv_def?: number
          iv_def_esp?: number
          iv_hp?: number
          iv_speed?: number
          level?: number
          nature?: string | null
          rarity?: string
          session_id?: string
          species_id?: string
          tipo?: string
          trait?: string | null
          uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "sala_protetor_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      spawn_tiers: {
        Row: {
          key: string
          sort_order: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          key: string
          sort_order: number
          weight: number
        }
        Update: {
          key?: string
          sort_order?: number
          weight?: number
        }
        Relationships: []
      }
      species: {
        Row: {
          base_atk_esp: number
          base_atk_fis: number
          base_def: number
          base_def_esp: number
          base_exp: number
          base_hp: number
          base_speed: number
          catch_rate: number
          dex_number: number
          evolves_at_level: number | null
          evolves_to: string | null
          growth_curve: string
          height_m: number | null
          id: string
          is_legendary: boolean
          is_special_evolution: boolean
          name: string
          spawn_tier: string
          type1: Database["public"]["Enums"]["element_type"]
          type2: Database["public"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          base_atk_esp: number
          base_atk_fis: number
          base_def: number
          base_def_esp: number
          base_exp: number
          base_hp: number
          base_speed: number
          catch_rate: number
          dex_number: number
          evolves_at_level?: number | null
          evolves_to?: string | null
          growth_curve: string
          height_m?: number | null
          id: string
          is_legendary?: boolean
          is_special_evolution?: boolean
          name: string
          spawn_tier: string
          type1: Database["public"]["Enums"]["element_type"]
          type2?: Database["public"]["Enums"]["element_type"] | null
        }
        Update: {
          base_atk_esp?: number
          base_atk_fis?: number
          base_def?: number
          base_def_esp?: number
          base_exp?: number
          base_hp?: number
          base_speed?: number
          catch_rate?: number
          dex_number?: number
          evolves_at_level?: number | null
          evolves_to?: string | null
          growth_curve?: string
          height_m?: number | null
          id?: string
          is_legendary?: boolean
          is_special_evolution?: boolean
          name?: string
          spawn_tier?: string
          type1?: Database["public"]["Enums"]["element_type"]
          type2?: Database["public"]["Enums"]["element_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "species_evolves_to_fkey"
            columns: ["evolves_to"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_spawn_tier_fkey"
            columns: ["spawn_tier"]
            isOneToOne: false
            referencedRelation: "spawn_tiers"
            referencedColumns: ["key"]
          },
        ]
      }
      species_evolution_options: {
        Row: {
          evolves_at_level: number
          evolves_to: string
          is_special_evolution: boolean
          ordem: number
          species_id: string
          stone_type: Database["public"]["Enums"]["element_type"] | null
        }
        ComputedFields: never
        Insert: {
          evolves_at_level: number
          evolves_to: string
          is_special_evolution?: boolean
          ordem?: number
          species_id: string
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Update: {
          evolves_at_level?: number
          evolves_to?: string
          is_special_evolution?: boolean
          ordem?: number
          species_id?: string
          stone_type?: Database["public"]["Enums"]["element_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "species_evolution_options_evolves_to_fkey"
            columns: ["evolves_to"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_evolution_options_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      species_moves: {
        Row: {
          level_req: number
          move_id: string
          sort_order: number
          species_id: string
        }
        ComputedFields: never
        Insert: {
          level_req: number
          move_id: string
          sort_order?: number
          species_id: string
        }
        Update: {
          level_req?: number
          move_id?: string
          sort_order?: number
          species_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "species_moves_move_id_fkey"
            columns: ["move_id"]
            isOneToOne: false
            referencedRelation: "moves"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "species_moves_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      sugestoes: {
        Row: {
          criada_em: string
          id: number
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          id?: never
          texto: string
          user_id: string
        }
        Update: {
          criada_em?: string
          id?: never
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      talento_catalogo: {
        Row: {
          arvore: string
          camada: number
          id: string
          marco: boolean
          max_nivel: number
        }
        ComputedFields: never
        Insert: {
          arvore: string
          camada: number
          id: string
          marco?: boolean
          max_nivel: number
        }
        Update: {
          arvore?: string
          camada?: number
          id?: string
          marco?: boolean
          max_nivel?: number
        }
        Relationships: []
      }
      tempo_jogado_arquivado: {
        Row: {
          atualizado_em: string
          segundos: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          segundos?: number
          user_id: string
        }
        Update: {
          atualizado_em?: string
          segundos?: number
          user_id?: string
        }
        Relationships: []
      }
      troca_log: {
        Row: {
          anfitriao_id: string
          convidado_id: string
          executada_em: string
          id: string
          oferta: NonNullable<Json>
          sessao_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          convidado_id: string
          executada_em?: string
          id?: string
          oferta: NonNullable<Json>
          sessao_id: string
          versao: number
        }
        Update: {
          anfitriao_id?: string
          convidado_id?: string
          executada_em?: string
          id?: string
          oferta?: NonNullable<Json>
          sessao_id?: string
          versao?: number
        }
        Relationships: []
      }
      troca_oferta: {
        Row: {
          criada_em: string
          dono_id: string
          id: string
          is_shiny: boolean | null
          item_id: string | null
          iv_percent: number | null
          level: number | null
          poke: Json | null
          poke_uid: string | null
          quantidade: number
          rarity: Database["public"]["Enums"]["rarity_tier"] | null
          sessao_id: string
          species_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          dono_id: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_percent?: number | null
          level?: number | null
          poke?: Json | null
          poke_uid?: string | null
          quantidade?: number
          rarity?: Database["public"]["Enums"]["rarity_tier"] | null
          sessao_id: string
          species_id?: string | null
          tipo: string
        }
        Update: {
          criada_em?: string
          dono_id?: string
          id?: string
          is_shiny?: boolean | null
          item_id?: string | null
          iv_percent?: number | null
          level?: number | null
          poke?: Json | null
          poke_uid?: string | null
          quantidade?: number
          rarity?: Database["public"]["Enums"]["rarity_tier"] | null
          sessao_id?: string
          species_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "troca_oferta_dono_id_fkey"
            columns: ["dono_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_oferta_dono_id_fkey"
            columns: ["dono_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_oferta_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_sessao_id_fkey"
            columns: ["sessao_id"]
            isOneToOne: false
            referencedRelation: "troca_sessao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "troca_oferta_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
        ]
      }
      troca_sessao: {
        Row: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        ComputedFields: never
        Insert: {
          anfitriao_id: string
          atualizada_em?: string
          convidado_id: string
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          versao?: number
          versao_confirmada_anfitriao?: number | null
          versao_confirmada_convidado?: number | null
        }
        Update: {
          anfitriao_id?: string
          atualizada_em?: string
          convidado_id?: string
          criada_em?: string
          encerrada_em?: string | null
          encerrada_por?: string | null
          estado?: string
          expira_em?: string
          id?: string
          versao?: number
          versao_confirmada_anfitriao?: number | null
          versao_confirmada_convidado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "troca_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_anfitriao_id_fkey"
            columns: ["anfitriao_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_convidado_id_fkey"
            columns: ["convidado_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "troca_sessao_encerrada_por_fkey"
            columns: ["encerrada_por"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      type_chart: {
        Row: {
          attacking_type: Database["public"]["Enums"]["element_type"]
          defending_type: Database["public"]["Enums"]["element_type"]
          multiplier: number
        }
        ComputedFields: never
        Insert: {
          attacking_type: Database["public"]["Enums"]["element_type"]
          defending_type: Database["public"]["Enums"]["element_type"]
          multiplier: number
        }
        Update: {
          attacking_type?: Database["public"]["Enums"]["element_type"]
          defending_type?: Database["public"]["Enums"]["element_type"]
          multiplier?: number
        }
        Relationships: []
      }
    }
    Views: {
      mercado_anuncios_ativos: {
        Row: {
          apenas_oferta: boolean | null
          buyer_id: string | null
          created_at: string | null
          currency: string | null
          expira_em: string | null
          id: string | null
          incremento_minimo: number | null
          is_shiny: boolean | null
          iv_atk_esp: number | null
          iv_atk_fis: number | null
          iv_def: number | null
          iv_def_esp: number | null
          iv_hp: number | null
          iv_percent: number | null
          iv_speed: number | null
          lance_minimo: number | null
          level: number | null
          melhor_oferta: number | null
          modo: string | null
          nature: string | null
          ofertas: number | null
          poke: Json | null
          poke_uid: string | null
          price: number | null
          rarity: Database["public"]["Enums"]["rarity_tier"] | null
          reservado_nome: string | null
          reservado_para: string | null
          seller_id: string | null
          sold_at: string | null
          species_id: string | null
          status: string | null
          vendedor: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "pokemon_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_listings_poke_uid_fkey"
            columns: ["poke_uid"]
            isOneToOne: false
            referencedRelation: "ranking_pokemon"
            referencedColumns: ["id"]
          },
        ]
      }
      mercado_historico_grupos: {
        Row: {
          currency: string | null
          dia: string | null
          is_shiny: boolean | null
          iv_faixa: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          species_id: string | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_historico_itens: {
        Row: {
          currency: string | null
          dia: string | null
          item_id: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_historico_pokes: {
        Row: {
          currency: string | null
          dia: string | null
          maximo: number | null
          mediana: number | null
          minimo: number | null
          negocios: number | null
          species_id: string | null
          volume: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_ofertas_recebidas: {
        Row: {
          buyer_id: string | null
          comprador: string | null
          created_at: string | null
          currency: string | null
          id: string | null
          is_shiny: boolean | null
          level: number | null
          listing_id: string | null
          resolved_at: string | null
          seller_id: string | null
          species_id: string | null
          status: string | null
          valor: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "market_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_offers_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "mercado_anuncios_ativos"
            referencedColumns: ["id"]
          },
        ]
      }
      mercado_resumo_historico_itens: {
        Row: {
          currency: string | null
          item_id: string | null
          mediana_24h: number | null
          mediana_7d: number | null
          negocios_30d: number | null
          volume_24h: number | null
          volume_30d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_resumo_historico_pokes: {
        Row: {
          currency: string | null
          mediana_24h: number | null
          mediana_7d: number | null
          negocios_30d: number | null
          species_id: string | null
          volume_24h: number | null
          volume_30d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      mercado_resumo_itens: {
        Row: {
          em_compra: number | null
          em_venda: number | null
          item_id: string | null
          melhor_compra: number | null
          melhor_venda: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      ranking_pokemon: {
        Row: {
          created_at: string | null
          disabled_abilities: Json | null
          exp: number | null
          hp: number | null
          id: string | null
          is_shiny: boolean | null
          iv_atk_esp: number | null
          iv_atk_fis: number | null
          iv_def: number | null
          iv_def_esp: number | null
          iv_hp: number | null
          iv_speed: number | null
          level: number | null
          location: Database["public"]["Enums"]["pokemon_location"] | null
          locked: boolean | null
          original_trainer: string | null
          rarity: Database["public"]["Enums"]["rarity_tier"] | null
          species_id: string | null
          stat_atk_esp: number | null
          stat_atk_fis: number | null
          stat_def: number | null
          stat_def_esp: number | null
          stat_hp: number | null
          stat_speed: number | null
          team_slot: number | null
          treinador: string | null
          unlocked_abilities: string[] | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "pokemon_instances_species_id_fkey"
            columns: ["species_id"]
            isOneToOne: false
            referencedRelation: "species"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "pokemon_instances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "treinadores_publico"
            referencedColumns: ["user_id"]
          },
        ]
      }
      treinadores_publico: {
        Row: {
          avatar: string | null
          eh_bot: boolean | null
          skin_treinador: string | null
          titulo: string | null
          trainer_exp: number | null
          trainer_level: number | null
          trainer_name: string | null
          user_id: string | null
          vitrine: string[] | null
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          eh_bot?: never
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number | null
          trainer_level?: number | null
          trainer_name?: string | null
          user_id?: string | null
          vitrine?: string[] | null
        }
        Update: {
          avatar?: string | null
          eh_bot?: never
          skin_treinador?: string | null
          titulo?: string | null
          trainer_exp?: number | null
          trainer_level?: number | null
          trainer_name?: string | null
          user_id?: string | null
          vitrine?: string[] | null
        }
        Relationships: []
      }
    }
    Functions: {
      _alvo_da_prova_de_profissao: {
        Args: { p_arvore: string; p_camada: number }
        Returns: number
      }
      _aplicar_resultado_ginasio: {
        Args: { p_desafio: string; p_resultado: string; p_ticks: number }
        Returns: Json
      }
      _aviso_de_ginasio: {
        Args: { p_assunto: string; p_corpo: string; p_para: string }
        Returns: undefined
      }
      _calcular_stat: {
        Args: {
          p_base: number
          p_is_hp: boolean
          p_iv: number
          p_level: number
        }
        Returns: number
      }
      _calcular_stats:
        | {
            Args: {
              p_is_shiny: boolean
              p_iv_atk_esp: number
              p_iv_atk_fis: number
              p_iv_def: number
              p_iv_def_esp: number
              p_iv_hp: number
              p_iv_speed: number
              p_level: number
              p_rarity: string
              p_species: Omit<
                Database["public"]["Tables"]["species"]["Row"],
                Database["public"]["Tables"]["species"]["ComputedFields"]
              >
            }
            Returns: {
              stat_atk_esp: number
              stat_atk_fis: number
              stat_def: number
              stat_def_esp: number
              stat_hp: number
              stat_speed: number
            }[]
          }
        | {
            Args: {
              p_is_shiny: boolean
              p_iv_atk_esp: number
              p_iv_atk_fis: number
              p_iv_def: number
              p_iv_def_esp: number
              p_iv_hp: number
              p_iv_speed: number
              p_level: number
              p_nature: string
              p_rarity: string
              p_species: Omit<
                Database["public"]["Tables"]["species"]["Row"],
                Database["public"]["Tables"]["species"]["ComputedFields"]
              >
            }
            Returns: {
              stat_atk_esp: number
              stat_atk_fis: number
              stat_def: number
              stat_def_esp: number
              stat_hp: number
              stat_speed: number
            }[]
          }
      _cartao_pvp_json: { Args: { p_user: string }; Returns: Json }
      _conceder_eevee_do_lance: {
        Args: { p_substitui_poke_uid?: string; p_user_id: string }
        Returns: boolean
      }
      _conceder_presente_de_ano_novo: {
        Args: { p_user: string }
        Returns: undefined
      }
      _defesa_viva: { Args: { p_defesa: Json; p_user: string }; Returns: Json }
      _desafios_de_ginasio: { Args: { p_user: string }; Returns: number }
      _descontar_abates_dos_ovos: {
        Args: { p_abates: number; p_user: string }
        Returns: undefined
      }
      _devolver_oferta: { Args: { p_sessao_id: string }; Returns: undefined }
      _dia_do_diario: { Args: Record<PropertyKey, never>; Returns: string }
      _equipe_de_ginasio: { Args: { p_user: string }; Returns: Json }
      _executar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _exigir_caca_salva: { Args: { p_user: string }; Returns: undefined }
      _indice_divisao_pvp: { Args: { p_divisao: string }; Returns: number }
      _insignias_da_liga: {
        Args: { p_faixa: number; p_user: string }
        Returns: number
      }
      _mesa_aberta_minha: {
        Args: { p_eu: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _moldura_da_conquista: { Args: { p_conquista: string }; Returns: string }
      _motivo_de_equipe_invalida: {
        Args: { p_equipe: Json; p_tipo: string }
        Returns: string
      }
      _motivo_de_nivel_no_ginasio: {
        Args: { p_equipe: Json; p_nivel: number }
        Returns: string
      }
      _mult_natureza: {
        Args: { p_nature: string; p_stat: string }
        Returns: number
      }
      _mural_json: {
        Args: { p_dia: string; p_user: string; p_uso: boolean }
        Returns: Json
      }
      _nome_do_ginasio: { Args: { p_id: string }; Returns: string }
      _preencher_mural: {
        Args: { p_dia: string; p_user: string; p_uso: boolean }
        Returns: undefined
      }
      _prova_de_profissao: {
        Args: { p_arvore: string; p_camada: number; p_user: string }
        Returns: number
      }
      _rotacionar_mandatos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _sequencia_do_diario: {
        Args: { p_dia: string; p_user: string }
        Returns: number
      }
      _sortear_contrato: {
        Args: { p_dia: string; p_slot: number; p_user: string }
        Returns: undefined
      }
      _sortear_contrato_de_uso: {
        Args: { p_dia: string; p_slot: number; p_user: string }
        Returns: undefined
      }
      _sortear_eevee_do_lance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      _temporada_pvp: { Args: { p_quando?: string }; Returns: string }
      _troca_teto_por_lado: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      _upsert_linhas: {
        Args: {
          p_conflito: string
          p_filtro?: string
          p_linhas: Json
          p_tabela: string
          p_user?: string
        }
        Returns: undefined
      }
      _vagas_validas: { Args: { p_slots: Json; p_user: string }; Returns: Json }
      _valor_venda_poke: {
        Args: { p_base_exp: number; p_level: number; p_rarity: string }
        Returns: number
      }
      abrir_dia: { Args: Record<PropertyKey, never>; Returns: Json }
      abrir_janela_do_flush: {
        Args: {
          p_ancora_lida: string
          p_com_bag: boolean
          p_com_dex: boolean
          p_marca: string
          p_nova_ancora: string
          p_session_id: string
          p_user: string
        }
        Returns: Json
      }
      abrir_presente_de_ano_novo: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      abrir_pvp: {
        Args: { p_convidado_id: string; p_poke: Json; p_pokemon_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      abrir_pvp_time: {
        Args: { p_convidado_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      abrir_troca: {
        Args: { p_convidado_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_pvp: {
        Args: { p_poke: Json; p_pokemon_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_pvp_time: {
        Args: { p_pokemon_ids: string[]; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aceitar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      alternar_habilidade: {
        Args: { p_ability_id: string; p_poke_id: string }
        Returns: Json
      }
      alternar_trava_item: { Args: { p_item_id: string }; Returns: Json }
      alternar_trava_poke: { Args: { p_poke_id: string }; Returns: Json }
      amigos_detalhados: { Args: Record<PropertyKey, never>; Returns: Json }
      anunciar_poke: {
        Args: {
          p_apenas_oferta: boolean
          p_currency: string
          p_poke_id: string
          p_price: number
        }
        Returns: Json
      }
      aplicar_resultado_pvp: {
        Args: {
          p_divisao_anfitriao: string
          p_divisao_convidado: string
          p_eventos: Json
          p_mmr_anfitriao: number
          p_mmr_convidado: number
          p_pdl_anfitriao: number
          p_pdl_convidado: number
          p_pdl_delta_anfitriao: number
          p_pdl_delta_convidado: number
          p_sessao_id: string
          p_vencedor_id: string
        }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      aprender_talento: { Args: { p_talento: string }; Returns: Json }
      atacar_ranqueado: {
        Args: Record<PropertyKey, never>
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ativar_bonus_retorno: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      ativar_preset_pvp: {
        Args: { p_posicao: number; p_tipo: string }
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      avaliar_conquistas: { Args: { p_user: string }; Returns: string[] }
      bloquear_jogador: { Args: { p_alvo_id: string }; Returns: Json }
      bloqueio_entre: { Args: { p_a: string; p_b: string }; Returns: boolean }
      cancelar_anuncio: { Args: { p_anuncio_id: string }; Returns: Json }
      cancelar_oferta: { Args: { p_oferta_id: string }; Returns: Json }
      cancelar_ordem_mercado: { Args: { p_ordem_id: string }; Returns: Json }
      cartao_pvp: { Args: { p_user: string }; Returns: Json }
      chocar_ovo: { Args: { p_ovo: string }; Returns: Json }
      coletar_anexo_correio: { Args: { p_mensagem_id: string }; Returns: Json }
      coletar_diario: { Args: { p_item: string }; Returns: Json }
      coletar_premio_de_progresso: {
        Args: { p_chave: string; p_escolha?: string }
        Returns: Json
      }
      colunas_diferentes: {
        Args: { p_base: Json; p_linha: Json }
        Returns: Json
      }
      comprar_anuncio: { Args: { p_anuncio_id: string }; Returns: Json }
      comprar_item: {
        Args: { p_item_id: string; p_qtd?: number }
        Returns: Json
      }
      concessao_inicial_de_itens: {
        Args: Record<PropertyKey, never>
        Returns: {
          item_id: string
          quantity: number
        }[]
      }
      concluir_demo: { Args: { p_payload: Json }; Returns: Json }
      configurar_auto: { Args: { p_patch: Json }; Returns: Json }
      configurar_profissao: {
        Args: { p_chave: string; p_valor: Json }
        Returns: Json
      }
      confirmar_troca: {
        Args: { p_sessao_id: string; p_versao: number }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      conquista_alvo: { Args: { p_regra: Json }; Returns: number }
      conquista_valor: {
        Args: { p_regra: Json; p_user: string }
        Returns: number
      }
      conversas: { Args: Record<PropertyKey, never>; Returns: Json }
      convite_de_retorno: { Args: Record<PropertyKey, never>; Returns: Json }
      creditar_drop_tm: {
        Args: {
          p_item_id: string
          p_origem: string
          p_qtd: number
          p_user_id: string
        }
        Returns: undefined
      }
      criar_leilao: {
        Args: {
          p_currency: string
          p_horas: number
          p_incremento_minimo: number
          p_lance_minimo: number
          p_poke_id: string
        }
        Returns: Json
      }
      criar_ordem_mercado: {
        Args: {
          p_item_id: string
          p_quantity: number
          p_side: string
          p_unit_price: number
        }
        Returns: Json
      }
      curar_equipe: { Args: Record<PropertyKey, never>; Returns: Json }
      dar_lance: {
        Args: { p_anuncio_id: string; p_valor: number }
        Returns: Json
      }
      definir_ativo: { Args: { p_poke_id: string }; Returns: Json }
      definir_avatar: { Args: { p_avatar: string }; Returns: Json }
      definir_defesa_do_ginasio: {
        Args: { p_ginasio: string; p_slots: Json }
        Returns: Json
      }
      definir_golpes_ativos: {
        Args: { p_ability_ids: string[]; p_poke_id: string }
        Returns: Json
      }
      definir_nome_do_treinador: { Args: { p_nome: string }; Returns: Json }
      definir_skin_treinador: { Args: { p_skin: string }; Returns: Json }
      definir_titulo: { Args: { p_conquista: string }; Returns: Json }
      definir_vitrine: { Args: { p_conquistas: string[] }; Returns: Json }
      desafiar_ginasio: {
        Args: {
          p_ginasio: string
          p_slots?: Json
          p_taxa?: number
          p_tipo: string
        }
        Returns: Json
      }
      desbloquear_hunt: { Args: { p_map_id: string }; Returns: Json }
      desbloquear_jogador: { Args: { p_alvo_id: string }; Returns: Json }
      desconfirmar_troca: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      encerrar_leiloes_vencidos: { Args: { p_limite?: number }; Returns: Json }
      encerrar_pvp: {
        Args: { p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      encerrar_troca: {
        Args: { p_motivo?: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensinar_tm: {
        Args: { p_item_id: string; p_poke_id: string }
        Returns: Json
      }
      entrar_no_flush: {
        Args: {
          p_agora: string
          p_aparelho?: string
          p_max_s: number
          p_min_s: number
          p_user: string
        }
        Returns: Json
      }
      entrar_no_flush_com_base: {
        Args: {
          p_agora: string
          p_aparelho: string
          p_base: Json
          p_max_s: number
          p_min_s: number
          p_user: string
        }
        Returns: Json
      }
      enviar_mensagem: {
        Args: {
          p_anexos?: Json
          p_anuncio_id?: string
          p_corpo: string
          p_para_id?: string
          p_para_nick?: string
        }
        Returns: Json
      }
      enviar_sugestao: { Args: { p_texto: string }; Returns: undefined }
      equipar_moldura_pvp: { Args: { p_moldura: string }; Returns: string }
      escolher_starter: { Args: { p_species_id: string }; Returns: Json }
      esta_online: { Args: { p_user_id: string }; Returns: boolean }
      evoluir_poke:
        | { Args: { p_poke_id: string }; Returns: Json }
        | { Args: { p_alvo?: string; p_poke_id: string }; Returns: Json }
      excluir_conversa: { Args: { p_contato_id: string }; Returns: Json }
      excluir_correio: { Args: { p_mensagem_id: string }; Returns: Json }
      expirar_trocas: { Args: Record<PropertyKey, never>; Returns: number }
      faixa_de_iv: { Args: { p: number }; Returns: string }
      fechar_janela_do_flush: {
        Args: {
          p_abates_ovos: number
          p_contadores: Json
          p_sessao: Json
          p_user: string
        }
        Returns: string[]
      }
      fechar_sessoes_inativas: { Args: { p_limite?: string }; Returns: number }
      ginasios_estado: { Args: Record<PropertyKey, never>; Returns: Json }
      gravar_e_fechar_janela: {
        Args: {
          p_abates_ovos: number
          p_contadores: Json
          p_hall?: string
          p_ops: Json
          p_patch: Json
          p_sessao: Json
          p_updated_at_esperado: string
          p_user: string
        }
        Returns: Json
      }
      gravar_estado_completo: {
        Args: {
          p_ops: Json
          p_patch: Json
          p_updated_at_esperado: string
          p_user: string
        }
        Returns: Json
      }
      gravar_flush_de_sessao: {
        Args: {
          p_ciclos: number
          p_poke_uid: string
          p_protetor: Json
          p_rng_draws: number
          p_rng_state: number
          p_sala_abates: number
          p_sala_chave: string
          p_sala_indice: number
          p_sequence_cleared: boolean
          p_sequence_hp: number
          p_sequence_index: number
          p_session_id: string
          p_simulated_seconds: number
        }
        Returns: undefined
      }
      gravar_progresso: {
        Args: {
          p_patch: Json
          p_updated_at_esperado: string
          p_user_id: string
        }
        Returns: Json
      }
      historico_do_ginasio: { Args: { p_ginasio: string }; Returns: Json }
      hunts_iniciais: { Args: Record<PropertyKey, never>; Returns: string[] }
      id_por_nome_de_treinador: { Args: { nome: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      ler_snapshot_do_flush: {
        Args: {
          p_com_bag: boolean
          p_com_dex: boolean
          p_com_missoes: boolean
          p_reivindicar: boolean
          p_user: string
        }
        Returns: Json
      }
      lista_de_retorno: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          faixa: string
          nick: string
          user_id: string
          visto_em: string
        }[]
      }
      marcar_conversa_lida: { Args: { p_contato_id: string }; Returns: Json }
      marcar_correio_lido: { Args: { p_mensagem_id: string }; Returns: Json }
      marcar_origem: {
        Args: {
          p_aparelho: string
          p_modo: string
          p_origem: string
          p_passo: string
        }
        Returns: undefined
      }
      marcar_passo_da_demo: { Args: { p_passo: string }; Returns: undefined }
      marcar_presenca: { Args: Record<PropertyKey, never>; Returns: undefined }
      meu_perfil: { Args: Record<PropertyKey, never>; Returns: Json }
      meu_rank_pvp: {
        Args: Record<PropertyKey, never>
        Returns: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        SetofOptions: {
          from: "*"
          to: "pvp_rank"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      meus_presets_pvp: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      minha_temporada_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      minha_troca: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_conquistas: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_missoes_especialidade: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      minhas_pendencias: { Args: Record<PropertyKey, never>; Returns: Json }
      minhas_profissoes: { Args: Record<PropertyKey, never>; Returns: Json }
      mover_ovo: {
        Args: { p_ovo: string; p_para_equipe: boolean }
        Returns: Json
      }
      mural_das_dicas: { Args: Record<PropertyKey, never>; Returns: Json }
      mural_de_contratos: { Args: { p_uso?: boolean }; Returns: Json }
      mural_de_lideres: { Args: Record<PropertyKey, never>; Returns: Json }
      nome_de_treinador_disponivel: { Args: { nome: string }; Returns: boolean }
      ofertar_no_anuncio: {
        Args: { p_anuncio_id: string; p_valor: number }
        Returns: Json
      }
      pedir_amizade: { Args: { p_nick: string }; Returns: Json }
      perfil_publico: { Args: { p_user_id: string }; Returns: Json }
      poke_satisfaz: {
        Args: {
          p_filtro: Json
          p_ivs: number[]
          p_level: number
          p_nature: string
          p_rarity: string
          p_shiny: boolean
          p_species: string
          p_trait: string
        }
        Returns: boolean
      }
      por_item_na_mesa: {
        Args: { p_item_id: string; p_quantidade: number; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      por_na_equipe: { Args: { p_poke_id: string }; Returns: Json }
      por_poke_na_mesa: {
        Args: { p_poke_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      preco_de_referencia: {
        Args: { p_chaves: string[] }
        Returns: {
          a_partir_de: number
          anuncios: number
          chave: string
          currency: string
          mediana_7d: number
          vendas_7d: number
        }[]
      }
      premios_de_progresso: { Args: Record<PropertyKey, never>; Returns: Json }
      purgar_sala_protetor: { Args: { p_limite?: string }; Returns: number }
      pvp_garantir_presets: { Args: { p_user: string }; Returns: undefined }
      pvp_garantir_rank: {
        Args: { p_user: string }
        Returns: {
          derrotas: number
          divisao: string
          mmr: number
          moldura_equipada: string | null
          partidas: number
          partidas_hoje: number
          pdl: number
          reset_em: string
          user_id: string
          vitorias: number
        }
        SetofOptions: {
          from: "*"
          to: "pvp_rank"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pvp_preset_pronto_ranqueado: {
        Args: { p_tipo: string; p_user: string }
        Returns: boolean
      }
      pvp_proximo_reset: { Args: { p_ref?: string }; Returns: string }
      pvp_snapshot_pokemon: {
        Args: { p_pokemon_ids: string[]; p_user: string }
        Returns: Json
      }
      pvp_snapshot_preset: {
        Args: { p_tipo: string; p_user: string }
        Returns: Json
      }
      pvp_snapshot_time: { Args: { p_user: string }; Returns: Json }
      pvp_validar_poke: {
        Args: { p_eu: string; p_poke: Json; p_pokemon_id: string }
        Returns: undefined
      }
      ranking_conquistas: {
        Args: { p_limite?: number }
        Returns: {
          feitas: number
          lendas: number
          platinado: boolean
          pontos: number
          titulo: string
          trainer_name: string
          user_id: string
        }[]
      }
      raridade_das_conquistas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      receber_presente_de_ano_novo: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      recusar_ofertas_pendentes: {
        Args: { p_anuncio_id: string; p_exceto?: string; p_motivo: string }
        Returns: number
      }
      refresh_mural: { Args: { p_uso?: boolean }; Returns: Json }
      registrar_conquistas_do_flush: {
        Args: { p_contadores: Json; p_user: string }
        Returns: string[]
      }
      registrar_evento_auditoria: {
        Args: {
          p_contexto?: Json
          p_mensagem: string
          p_nivel?: string
          p_rota: string
        }
        Returns: undefined
      }
      registrar_origem_da_sessao: {
        Args: { p_aparelho: string; p_modo: string; p_origem: string }
        Returns: undefined
      }
      registrar_primeira_sessao: {
        Args: { p_marcos: string[]; p_segundos: number; p_tela: string }
        Returns: undefined
      }
      registrar_resultado_pvp: {
        Args: { p_sessao_id: string; p_vencedor_id: string }
        Returns: {
          anfitriao_id: string
          anfitriao_poke: Json | null
          anfitriao_pokemon_id: string | null
          anfitriao_reporte: string | null
          anfitriao_time: Json | null
          convidado_id: string
          convidado_poke: Json | null
          convidado_pokemon_id: string | null
          convidado_reporte: string | null
          convidado_time: Json | null
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          modo: string
          vencedor_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pvp_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reiniciar_jogo: { Args: Record<PropertyKey, never>; Returns: undefined }
      reivindicar_contrato: { Args: { p_slot: number }; Returns: Json }
      reivindicar_missao: {
        Args: { p_species_id: string; p_tipo: string }
        Returns: Json
      }
      reivindicar_niveis_de_treinador: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      reivindicar_objetivo: { Args: { p_objetivo: string }; Returns: Json }
      reivindicar_passo: { Args: { p_passo: string }; Returns: Json }
      remover_amizade: { Args: { p_amigo_id: string }; Returns: Json }
      reordenar_equipe: { Args: { p_ordem: string[] }; Returns: Json }
      reservar_anuncio: {
        Args: { p_anuncio_id: string; p_para_id?: string; p_price?: number }
        Returns: Json
      }
      resetar_profissao: { Args: { p_arvore: string }; Returns: Json }
      resolver_ivs: {
        Args: { p_aceitar: boolean; p_poke_id: string }
        Returns: Json
      }
      responder_oferta: {
        Args: { p_aceitar: boolean; p_oferta_id: string }
        Returns: Json
      }
      responder_pedido_amizade: {
        Args: { p_aceitar: boolean; p_mensagem_id: string }
        Returns: Json
      }
      salvar_preset_pvp: {
        Args: {
          p_nome: string
          p_posicao: number
          p_slots: Json
          p_tipo: string
        }
        Returns: {
          ativo: boolean
          atualizado_em: string
          nome: string
          posicao: number
          slots: NonNullable<Json>
          tipo: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pvp_preset"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      segurar_item: {
        Args: { p_item_id?: string; p_poke_id: string }
        Returns: Json
      }
      somar_contadores: {
        Args: { p_deltas: Json; p_user: string }
        Returns: undefined
      }
      sortear_ivs: { Args: { p_poke_id: string }; Returns: Json }
      subir_nivel_especialidade: {
        Args: { p_tipo: string; p_trilha: string }
        Returns: Json
      }
      taxa_de_venda: {
        Args: { p_currency: string; p_valor: number }
        Returns: number
      }
      taxa_do_mercado: { Args: Record<PropertyKey, never>; Returns: Json }
      tem_outra_sessao_de_auth_ativa: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tem_outro_aparelho_online: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      tirar_da_equipe: { Args: { p_poke_id: string }; Returns: Json }
      tirar_item_da_mesa: {
        Args: { p_item_id: string; p_quantidade: number; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tirar_poke_da_mesa: {
        Args: { p_poke_id: string; p_sessao_id: string }
        Returns: {
          anfitriao_id: string
          atualizada_em: string
          convidado_id: string
          criada_em: string
          encerrada_em: string | null
          encerrada_por: string | null
          estado: string
          expira_em: string
          id: string
          versao: number
          versao_confirmada_anfitriao: number | null
          versao_confirmada_convidado: number | null
        }
        SetofOptions: {
          from: "*"
          to: "troca_sessao"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      top_da_liga_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      trocar_contrato_de_uso: { Args: { p_slot: number }; Returns: Json }
      trocar_natureza: {
        Args: { p_custo: number; p_natureza: string; p_poke_id: string }
        Returns: Json
      }
      usar_item: { Args: { p_item_id: string }; Returns: Json }
      vender_item: {
        Args: { p_item_id: string; p_qtd?: number }
        Returns: Json
      }
      vender_poke: { Args: { p_poke_id: string }; Returns: Json }
      vender_pokes: { Args: { p_poke_ids: string[] }; Returns: Json }
      vender_todos_itens: { Args: Record<PropertyKey, never>; Returns: Json }
      virar_temporada_pvp: { Args: Record<PropertyKey, never>; Returns: Json }
      vitrine_de_pokes: {
        Args: {
          p_especies?: string[]
          p_iv_min?: number
          p_moedas?: string[]
          p_nivel_min?: number
          p_ordem?: string
          p_pagina?: number
          p_por_pagina?: number
          p_raridades?: string[]
          p_shiny?: boolean
          p_so_lance?: boolean
          p_termo?: string
        }
        Returns: {
          a_partir_de: number
          anuncios: number
          currency: string
          is_shiny: boolean
          iv_faixa: string
          maior_iv: number
          maior_nivel: number
          menor_nivel: number
          raridades: string[]
          recente: string
          species_id: string
          total: number
        }[]
      }
      wipe_inventario_e_economia: {
        Args: Record<PropertyKey, never>
        Returns: {
          jogadores_afetados: number
          linhas_de_item_apagadas: number
        }[]
      }
      wipe_mundo_social: {
        Args: Record<PropertyKey, never>
        Returns: {
          amizades: number
          anuncios: number
          chat: number
          entregas: number
          mensagens: number
          negocios: number
          ordens: number
        }[]
      }
      wipe_todos_os_saves: {
        Args: Record<PropertyKey, never>
        Returns: {
          jogadores_resetados: number
          pokes_apagados: number
          sessoes_fechadas: number
        }[]
      }
    }
    Enums: {
      admin_role: "support" | "owner"
      day_period: "morn" | "day" | "nite"
      element_type:
        | "NORMAL"
        | "FIRE"
        | "WATER"
        | "ELECTRIC"
        | "GRASS"
        | "ICE"
        | "FIGHTING"
        | "POISON"
        | "GROUND"
        | "FLYING"
        | "PSYCHIC"
        | "BUG"
        | "ROCK"
        | "GHOST"
        | "DRAGON"
        | "DARK"
        | "STEEL"
        | "FAIRY"
      item_kind:
        | "ball"
        | "potion"
        | "revive"
        | "rod"
        | "stone"
        | "status_heal"
        | "tm"
        | "held"
        | "evento"
      map_continent: "johto" | "kanto"
      move_category: "physical" | "special"
      move_target: "single" | "aoe"
      pokemon_location: "team" | "bag" | "market" | "troca"
      rarity_tier:
        | "comum"
        | "incomum"
        | "raro"
        | "ultra"
        | "legendary"
        | "mythic"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  dev: {
    Enums: {
      admin_role: ["support", "owner"],
      day_period: ["morn", "day", "nite"],
      element_type: [
        "NORMAL",
        "FIRE",
        "WATER",
        "ELECTRIC",
        "GRASS",
        "ICE",
        "FIGHTING",
        "POISON",
        "GROUND",
        "FLYING",
        "PSYCHIC",
        "BUG",
        "ROCK",
        "GHOST",
        "DRAGON",
        "DARK",
        "STEEL",
        "FAIRY",
      ],
      item_kind: [
        "ball",
        "potion",
        "revive",
        "rod",
        "stone",
        "status_heal",
        "tm",
        "held",
        "evento",
      ],
      map_continent: ["johto", "kanto"],
      move_category: ["physical", "special"],
      move_target: ["single", "aoe"],
      pokemon_location: ["team", "bag", "market", "troca"],
      rarity_tier: ["comum", "incomum", "raro", "ultra", "legendary", "mythic"],
    },
  },
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      admin_role: ["support", "owner"],
      day_period: ["morn", "day", "nite"],
      element_type: [
        "NORMAL",
        "FIRE",
        "WATER",
        "ELECTRIC",
        "GRASS",
        "ICE",
        "FIGHTING",
        "POISON",
        "GROUND",
        "FLYING",
        "PSYCHIC",
        "BUG",
        "ROCK",
        "GHOST",
        "DRAGON",
        "DARK",
        "STEEL",
        "FAIRY",
      ],
      item_kind: [
        "ball",
        "potion",
        "revive",
        "rod",
        "stone",
        "status_heal",
        "tm",
        "held",
        "evento",
      ],
      map_continent: ["johto", "kanto"],
      move_category: ["physical", "special"],
      move_target: ["single", "aoe"],
      pokemon_location: ["team", "bag", "market", "troca"],
      rarity_tier: ["comum", "incomum", "raro", "ultra", "legendary", "mythic"],
    },
  },
} as const
