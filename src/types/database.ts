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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          metadata: Json
          organization_id: string
          project_id: string | null
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json
          organization_id: string
          project_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json
          organization_id?: string
          project_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_outputs: {
        Row: {
          agent_type: string
          brand_id: string | null
          created_at: string
          id: string
          input_summary: string | null
          metadata: Json
          organization_id: string
          output_text: string
          rating: number | null
          status: string
          user_id: string
        }
        Insert: {
          agent_type: string
          brand_id?: string | null
          created_at?: string
          id?: string
          input_summary?: string | null
          metadata?: Json
          organization_id: string
          output_text: string
          rating?: number | null
          status?: string
          user_id: string
        }
        Update: {
          agent_type?: string
          brand_id?: string | null
          created_at?: string
          id?: string
          input_summary?: string | null
          metadata?: Json
          organization_id?: string
          output_text?: string
          rating?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_outputs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_outputs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      annotations: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deliverable_id: string
          height_percent: number | null
          id: string
          is_resolved: boolean
          type: Database["public"]["Enums"]["annotation_type"]
          updated_at: string
          version: number
          width_percent: number | null
          x_percent: number
          y_percent: number
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deliverable_id: string
          height_percent?: number | null
          id?: string
          is_resolved?: boolean
          type?: Database["public"]["Enums"]["annotation_type"]
          updated_at?: string
          version?: number
          width_percent?: number | null
          x_percent: number
          y_percent: number
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deliverable_id?: string
          height_percent?: number | null
          id?: string
          is_resolved?: boolean
          type?: Database["public"]["Enums"]["annotation_type"]
          updated_at?: string
          version?: number
          width_percent?: number | null
          x_percent?: number
          y_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "annotations_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "deliverables"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_revoked: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          organization_id: string
          revoked_at: string | null
          scopes: string[]
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_revoked?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          organization_id: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_revoked?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          organization_id?: string
          revoked_at?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          brand_id: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          metadata: Json
          mime_type: string | null
          name: string
          organization_id: string
          project_id: string | null
          tags: string[] | null
          thumbnail_url: string | null
          type: Database["public"]["Enums"]["asset_type"]
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          brand_id?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          metadata?: Json
          mime_type?: string | null
          name: string
          organization_id: string
          project_id?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          type?: Database["public"]["Enums"]["asset_type"]
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          brand_id?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          metadata?: Json
          mime_type?: string | null
          name?: string
          organization_id?: string
          project_id?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          type?: Database["public"]["Enums"]["asset_type"]
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "assets_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          action: Json
          conditions: Json
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          priority: number
          rule_type: string
          updated_at: string
        }
        Insert: {
          action?: Json
          conditions?: Json
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          priority?: number
          rule_type: string
          updated_at?: string
        }
        Update: {
          action?: Json
          conditions?: Json
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          priority?: number
          rule_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_contacts: {
        Row: {
          brand_id: string
          created_at: string
          email: string | null
          id: string
          is_primary: boolean
          job_title: string | null
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          brand_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          job_title?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary?: boolean
          job_title?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_contacts_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_credentials: {
        Row: {
          brand_id: string
          category: string
          created_at: string
          created_by: string
          id: string
          label: string
          last_viewed_at: string | null
          last_viewed_by: string | null
          notes: string | null
          organization_id: string
          secret_encrypted: string
          updated_at: string
          url: string | null
          username: string | null
        }
        Insert: {
          brand_id: string
          category?: string
          created_at?: string
          created_by: string
          id?: string
          label: string
          last_viewed_at?: string | null
          last_viewed_by?: string | null
          notes?: string | null
          organization_id: string
          secret_encrypted: string
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Update: {
          brand_id?: string
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          label?: string
          last_viewed_at?: string | null
          last_viewed_by?: string | null
          notes?: string | null
          organization_id?: string
          secret_encrypted?: string
          updated_at?: string
          url?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_credentials_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_credentials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_strategies: {
        Row: {
          audience_personas: Json
          brand_id: string
          campaign_objectives: Json
          competitive_notes: string | null
          content_pillars: Json
          created_at: string
          id: string
          organization_id: string
          tone_profiles: Json
          updated_at: string
        }
        Insert: {
          audience_personas?: Json
          brand_id: string
          campaign_objectives?: Json
          competitive_notes?: string | null
          content_pillars?: Json
          created_at?: string
          id?: string
          organization_id: string
          tone_profiles?: Json
          updated_at?: string
        }
        Update: {
          audience_personas?: Json
          brand_id?: string
          campaign_objectives?: Json
          competitive_notes?: string | null
          content_pillars?: Json
          created_at?: string
          id?: string
          organization_id?: string
          tone_profiles?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_strategies_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: true
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_strategies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          colors: Json
          created_at: string
          description: string | null
          fonts: Json
          guidelines: Json
          id: string
          is_active: boolean
          logo_url: string | null
          name: string
          organization_id: string
          platforms: Database["public"]["Enums"]["content_platform"][] | null
          settings: Json
          slug: string
          updated_at: string
          website_url: string | null
        }
        Insert: {
          colors?: Json
          created_at?: string
          description?: string | null
          fonts?: Json
          guidelines?: Json
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name: string
          organization_id: string
          platforms?: Database["public"]["Enums"]["content_platform"][] | null
          settings?: Json
          slug: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          colors?: Json
          created_at?: string
          description?: string | null
          fonts?: Json
          guidelines?: Json
          id?: string
          is_active?: boolean
          logo_url?: string | null
          name?: string
          organization_id?: string
          platforms?: Database["public"]["Enums"]["content_platform"][] | null
          settings?: Json
          slug?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brands_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      briefs: {
        Row: {
          body: Json
          created_at: string
          created_by: string
          generated_by_ai: boolean
          id: string
          organization_id: string
          project_id: string | null
          source_meeting_id: string | null
          task_id: string | null
          title: string
          type: Database["public"]["Enums"]["brief_type"]
          updated_at: string
        }
        Insert: {
          body?: Json
          created_at?: string
          created_by: string
          generated_by_ai?: boolean
          id?: string
          organization_id: string
          project_id?: string | null
          source_meeting_id?: string | null
          task_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["brief_type"]
          updated_at?: string
        }
        Update: {
          body?: Json
          created_at?: string
          created_by?: string
          generated_by_ai?: boolean
          id?: string
          organization_id?: string
          project_id?: string | null
          source_meeting_id?: string | null
          task_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["brief_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "briefs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_source_meeting_id_fkey"
            columns: ["source_meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_event_attendees: {
        Row: {
          email: string | null
          event_id: string
          id: string
          name: string | null
          status: string
          user_id: string | null
        }
        Insert: {
          email?: string | null
          event_id: string
          id?: string
          name?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          email?: string | null
          event_id?: string
          id?: string
          name?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          ends_at: string
          google_event_id: string | null
          id: string
          is_all_day: boolean
          location: string | null
          meeting_id: string | null
          organization_id: string
          recurrence_rule: string | null
          room_id: string | null
          starts_at: string
          title: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          ends_at: string
          google_event_id?: string | null
          id?: string
          is_all_day?: boolean
          location?: string | null
          meeting_id?: string | null
          organization_id: string
          recurrence_rule?: string | null
          room_id?: string | null
          starts_at: string
          title: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string
          google_event_id?: string | null
          id?: string
          is_all_day?: boolean
          location?: string | null
          meeting_id?: string | null
          organization_id?: string
          recurrence_rule?: string | null
          room_id?: string | null
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "meeting_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_members: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_members_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_messages: {
        Row: {
          attachments: Json
          channel_id: string
          content: string
          created_at: string
          id: string
          is_edited: boolean
          last_reply_at: string | null
          mentions: string[]
          parent_message_id: string | null
          reply_count: number
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attachments?: Json
          channel_id: string
          content: string
          created_at?: string
          id?: string
          is_edited?: boolean
          last_reply_at?: string | null
          mentions?: string[]
          parent_message_id?: string | null
          reply_count?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attachments?: Json
          channel_id?: string
          content?: string
          created_at?: string
          id?: string
          is_edited?: boolean
          last_reply_at?: string | null
          mentions?: string[]
          parent_message_id?: string | null
          reply_count?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "channel_messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channel_messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "channel_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          organization_id: string
          pinned_message_ids: string[]
          project_id: string | null
          type: Database["public"]["Enums"]["channel_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          organization_id: string
          pinned_message_ids?: string[]
          project_id?: string | null
          type?: Database["public"]["Enums"]["channel_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          organization_id?: string
          pinned_message_ids?: string[]
          project_id?: string | null
          type?: Database["public"]["Enums"]["channel_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channels_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "channels_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      client_access: {
        Row: {
          brand_id: string
          created_at: string
          id: string
          permissions: Json
          user_id: string
        }
        Insert: {
          brand_id: string
          created_at?: string
          id?: string
          permissions?: Json
          user_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          id?: string
          permissions?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_access_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          attachments: string[] | null
          author_id: string
          body: string
          created_at: string
          id: string
          is_internal: boolean
          is_resolved: boolean
          parent_id: string | null
          task_id: string
          updated_at: string
        }
        Insert: {
          attachments?: string[] | null
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_internal?: boolean
          is_resolved?: boolean
          parent_id?: string | null
          task_id: string
          updated_at?: string
        }
        Update: {
          attachments?: string[] | null
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_internal?: boolean
          is_resolved?: boolean
          parent_id?: string | null
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          body: string | null
          created_at: string
          hashtags: string[] | null
          id: string
          media_urls: string[] | null
          metadata: Json
          platform: Database["public"]["Enums"]["content_platform"]
          published_at: string | null
          published_url: string | null
          scheduled_at: string | null
          task_id: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          hashtags?: string[] | null
          id?: string
          media_urls?: string[] | null
          metadata?: Json
          platform: Database["public"]["Enums"]["content_platform"]
          published_at?: string | null
          published_url?: string | null
          scheduled_at?: string | null
          task_id: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          hashtags?: string[] | null
          id?: string
          media_urls?: string[] | null
          metadata?: Json
          platform?: Database["public"]["Enums"]["content_platform"]
          published_at?: string | null
          published_url?: string | null
          scheduled_at?: string | null
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      content_versions: {
        Row: {
          body: string | null
          change_note: string | null
          content_item_id: string
          created_at: string
          created_by: string
          id: string
          media_urls: string[] | null
          version_number: number
        }
        Insert: {
          body?: string | null
          change_note?: string | null
          content_item_id: string
          created_at?: string
          created_by: string
          id?: string
          media_urls?: string[] | null
          version_number: number
        }
        Update: {
          body?: string | null
          change_note?: string | null
          content_item_id?: string
          created_at?: string
          created_by?: string
          id?: string
          media_urls?: string[] | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "content_versions_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverable_versions: {
        Row: {
          change_note: string | null
          created_at: string
          created_by: string
          deliverable_id: string
          file_name: string | null
          file_size: number | null
          file_url: string
          id: string
          version_number: number
        }
        Insert: {
          change_note?: string | null
          created_at?: string
          created_by: string
          deliverable_id: string
          file_name?: string | null
          file_size?: number | null
          file_url: string
          id?: string
          version_number: number
        }
        Update: {
          change_note?: string | null
          created_at?: string
          created_by?: string
          deliverable_id?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string
          id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "deliverable_versions_deliverable_id_fkey"
            columns: ["deliverable_id"]
            isOneToOne: false
            referencedRelation: "deliverables"
            referencedColumns: ["id"]
          },
        ]
      }
      deliverables: {
        Row: {
          created_at: string
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          metadata: Json
          status: Database["public"]["Enums"]["deliverable_status"]
          task_id: string
          type: Database["public"]["Enums"]["deliverable_type"]
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          metadata?: Json
          status?: Database["public"]["Enums"]["deliverable_status"]
          task_id: string
          type?: Database["public"]["Enums"]["deliverable_type"]
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          metadata?: Json
          status?: Database["public"]["Enums"]["deliverable_status"]
          task_id?: string
          type?: Database["public"]["Enums"]["deliverable_type"]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "deliverables_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          color: string
          created_at: string
          description: string | null
          id: string
          name: string
          organization_id: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          organization_id: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_attachments: {
        Row: {
          content_type: string | null
          created_at: string | null
          file_name: string
          id: string
          message_id: string
          provider_attachment_id: string | null
          size_bytes: number | null
          storage_url: string | null
        }
        Insert: {
          content_type?: string | null
          created_at?: string | null
          file_name: string
          id?: string
          message_id: string
          provider_attachment_id?: string | null
          size_bytes?: number | null
          storage_url?: string | null
        }
        Update: {
          content_type?: string | null
          created_at?: string | null
          file_name?: string
          id?: string
          message_id?: string
          provider_attachment_id?: string | null
          size_bytes?: number | null
          storage_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "email_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      email_connections: {
        Row: {
          access_token: string
          created_at: string | null
          display_name: string | null
          email_address: string
          id: string
          is_active: boolean | null
          last_synced_at: string | null
          organization_id: string
          provider: string
          refresh_token: string | null
          sync_cursor: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
          watch_expiry: string | null
          watch_resource_id: string | null
        }
        Insert: {
          access_token: string
          created_at?: string | null
          display_name?: string | null
          email_address: string
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          organization_id: string
          provider: string
          refresh_token?: string | null
          sync_cursor?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
          watch_expiry?: string | null
          watch_resource_id?: string | null
        }
        Update: {
          access_token?: string
          created_at?: string | null
          display_name?: string | null
          email_address?: string
          id?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          organization_id?: string
          provider?: string
          refresh_token?: string | null
          sync_cursor?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
          watch_expiry?: string | null
          watch_resource_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_messages: {
        Row: {
          bcc_addresses: string[] | null
          body_html: string | null
          body_text: string | null
          cc_addresses: string[] | null
          created_at: string | null
          from_address: string
          from_name: string | null
          headers: Json | null
          id: string
          is_outbound: boolean | null
          provider_message_id: string
          sent_at: string
          subject: string | null
          thread_id: string
          to_addresses: string[] | null
        }
        Insert: {
          bcc_addresses?: string[] | null
          body_html?: string | null
          body_text?: string | null
          cc_addresses?: string[] | null
          created_at?: string | null
          from_address: string
          from_name?: string | null
          headers?: Json | null
          id?: string
          is_outbound?: boolean | null
          provider_message_id: string
          sent_at: string
          subject?: string | null
          thread_id: string
          to_addresses?: string[] | null
        }
        Update: {
          bcc_addresses?: string[] | null
          body_html?: string | null
          body_text?: string | null
          cc_addresses?: string[] | null
          created_at?: string | null
          from_address?: string
          from_name?: string | null
          headers?: Json | null
          id?: string
          is_outbound?: boolean | null
          provider_message_id?: string
          sent_at?: string
          subject?: string | null
          thread_id?: string
          to_addresses?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "email_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "email_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      email_threads: {
        Row: {
          brand_id: string | null
          connection_id: string
          created_at: string | null
          id: string
          is_archived: boolean | null
          is_read: boolean | null
          is_starred: boolean | null
          last_message_at: string
          linked_by: string | null
          message_count: number | null
          organization_id: string
          participants: string[] | null
          project_id: string | null
          provider_thread_id: string
          snippet: string | null
          subject: string
          updated_at: string | null
        }
        Insert: {
          brand_id?: string | null
          connection_id: string
          created_at?: string | null
          id?: string
          is_archived?: boolean | null
          is_read?: boolean | null
          is_starred?: boolean | null
          last_message_at: string
          linked_by?: string | null
          message_count?: number | null
          organization_id: string
          participants?: string[] | null
          project_id?: string | null
          provider_thread_id: string
          snippet?: string | null
          subject: string
          updated_at?: string | null
        }
        Update: {
          brand_id?: string | null
          connection_id?: string
          created_at?: string | null
          id?: string
          is_archived?: boolean | null
          is_read?: boolean | null
          is_starred?: boolean | null
          last_message_at?: string
          linked_by?: string | null
          message_count?: number | null
          organization_id?: string
          participants?: string[] | null
          project_id?: string | null
          provider_thread_id?: string
          snippet?: string | null
          subject?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_threads_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "email_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_threads_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      embeddings: {
        Row: {
          brand_id: string | null
          chunk_index: number
          chunk_text: string
          created_at: string
          embedding: string
          id: string
          metadata: Json
          organization_id: string
          source_id: string
          source_type: Database["public"]["Enums"]["embedding_source_type"]
        }
        Insert: {
          brand_id?: string | null
          chunk_index?: number
          chunk_text: string
          created_at?: string
          embedding: string
          id?: string
          metadata?: Json
          organization_id: string
          source_id: string
          source_type: Database["public"]["Enums"]["embedding_source_type"]
        }
        Update: {
          brand_id?: string | null
          chunk_index?: number
          chunk_text?: string
          created_at?: string
          embedding?: string
          id?: string
          metadata?: Json
          organization_id?: string
          source_id?: string
          source_type?: Database["public"]["Enums"]["embedding_source_type"]
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "embeddings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      figma_connections: {
        Row: {
          access_token: string
          created_at: string | null
          figma_email: string | null
          figma_team_ids: string[] | null
          figma_user_id: string
          figma_user_name: string | null
          id: string
          metadata: Json | null
          organization_id: string
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          access_token: string
          created_at?: string | null
          figma_email?: string | null
          figma_team_ids?: string[] | null
          figma_user_id: string
          figma_user_name?: string | null
          id?: string
          metadata?: Json | null
          organization_id: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string | null
          figma_email?: string | null
          figma_team_ids?: string[] | null
          figma_user_id?: string
          figma_user_name?: string | null
          id?: string
          metadata?: Json | null
          organization_id?: string
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "figma_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_connections: {
        Row: {
          access_token: string
          created_at: string
          display_name: string | null
          email_address: string
          id: string
          is_active: boolean
          last_synced_at: string | null
          organization_id: string
          refresh_token: string | null
          sync_token: string | null
          token_expires_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_token: string
          created_at?: string
          display_name?: string | null
          email_address: string
          id?: string
          is_active?: boolean
          last_synced_at?: string | null
          organization_id: string
          refresh_token?: string | null
          sync_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          display_name?: string | null
          email_address?: string
          id?: string
          is_active?: boolean
          last_synced_at?: string | null
          organization_id?: string
          refresh_token?: string | null
          sync_token?: string | null
          token_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_calendar_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      hubspot_connections: {
        Row: {
          access_token: string
          connected_by: string | null
          created_at: string | null
          expires_at: string
          id: string
          organization_id: string | null
          portal_id: string
          refresh_token: string
        }
        Insert: {
          access_token: string
          connected_by?: string | null
          created_at?: string | null
          expires_at: string
          id?: string
          organization_id?: string | null
          portal_id: string
          refresh_token: string
        }
        Update: {
          access_token?: string
          connected_by?: string | null
          created_at?: string | null
          expires_at?: string
          id?: string
          organization_id?: string | null
          portal_id?: string
          refresh_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "hubspot_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string
          department_id: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string
          job_title: string | null
          organization_id: string
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["invite_status"]
          token: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          job_title?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          job_title?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_counters: {
        Row: {
          last_number: number
          organization_id: string
        }
        Insert: {
          last_number?: number
          organization_id: string
        }
        Update: {
          last_number?: number
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_counters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_line_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          invoice_id: string
          quantity: number
          sort_order: number
          unit_price: number
        }
        Insert: {
          amount?: number
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_schedule_line_items: {
        Row: {
          description: string
          id: string
          quantity: number
          schedule_id: string
          sort_order: number
          unit_price: number
        }
        Insert: {
          description: string
          id?: string
          quantity?: number
          schedule_id: string
          sort_order?: number
          unit_price?: number
        }
        Update: {
          description?: string
          id?: string
          quantity?: number
          schedule_id?: string
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_schedule_line_items_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "invoice_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_schedules: {
        Row: {
          anchor_day: number
          auto_send: boolean
          brand_id: string
          cadence: Database["public"]["Enums"]["invoice_cadence"]
          created_at: string
          created_by: string
          currency: string
          end_date: string | null
          id: string
          is_active: boolean
          last_generated_at: string | null
          name: string
          next_issue_date: string
          notes: string | null
          organization_id: string
          project_id: string | null
          tax_rate: number | null
          updated_at: string
        }
        Insert: {
          anchor_day?: number
          auto_send?: boolean
          brand_id: string
          cadence?: Database["public"]["Enums"]["invoice_cadence"]
          created_at?: string
          created_by: string
          currency?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          last_generated_at?: string | null
          name: string
          next_issue_date: string
          notes?: string | null
          organization_id: string
          project_id?: string | null
          tax_rate?: number | null
          updated_at?: string
        }
        Update: {
          anchor_day?: number
          auto_send?: boolean
          brand_id?: string
          cadence?: Database["public"]["Enums"]["invoice_cadence"]
          created_at?: string
          created_by?: string
          currency?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          last_generated_at?: string | null
          name?: string
          next_issue_date?: string
          notes?: string | null
          organization_id?: string
          project_id?: string | null
          tax_rate?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_schedules_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_schedules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_schedules_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          brand_id: string
          created_at: string
          created_by: string
          currency: string
          due_date: string | null
          emailed_at: string | null
          emailed_to: string | null
          id: string
          issue_date: string
          notes: string | null
          number: number
          organization_id: string
          paid_at: string | null
          pdf_url: string | null
          period_end: string | null
          period_start: string | null
          project_id: string | null
          reference: string
          schedule_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          tax_amount: number
          tax_rate: number | null
          total: number
          updated_at: string
        }
        Insert: {
          brand_id: string
          created_at?: string
          created_by: string
          currency?: string
          due_date?: string | null
          emailed_at?: string | null
          emailed_to?: string | null
          id?: string
          issue_date?: string
          notes?: string | null
          number: number
          organization_id: string
          paid_at?: string | null
          pdf_url?: string | null
          period_end?: string | null
          period_start?: string | null
          project_id?: string | null
          reference: string
          schedule_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax_amount?: number
          tax_rate?: number | null
          total?: number
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          due_date?: string | null
          emailed_at?: string | null
          emailed_to?: string | null
          id?: string
          issue_date?: string
          notes?: string | null
          number?: number
          organization_id?: string
          paid_at?: string | null
          pdf_url?: string | null
          period_end?: string | null
          period_start?: string | null
          project_id?: string | null
          reference?: string
          schedule_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax_amount?: number
          tax_rate?: number | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "invoice_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_document_locks: {
        Row: {
          document_id: string
          expires_at: string | null
          field_name: string
          locked_at: string | null
          locked_by: string | null
        }
        Insert: {
          document_id: string
          expires_at?: string | null
          field_name: string
          locked_at?: string | null
          locked_by?: string | null
        }
        Update: {
          document_id?: string
          expires_at?: string | null
          field_name?: string
          locked_at?: string | null
          locked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kb_document_locks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_base_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_base_documents: {
        Row: {
          auto_fill_source: string | null
          auto_fill_source_url: string | null
          brand_id: string | null
          category: string
          chunk_count: number
          content_type: string | null
          created_at: string
          current_version: number | null
          description: string | null
          embedding_status: string
          error_message: string | null
          extracted_text: string | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          is_public: boolean | null
          knowledge_scope: string
          last_edited_at: string | null
          last_edited_by: string | null
          mime_type: string | null
          organization_id: string
          project_id: string | null
          public_expires_at: string | null
          public_password_hash: string | null
          public_slug: string | null
          public_view_count: number | null
          source_type: string
          source_url: string | null
          structured_data: Json | null
          title: string
          updated_at: string
          uploaded_by: string
          word_count: number | null
        }
        Insert: {
          auto_fill_source?: string | null
          auto_fill_source_url?: string | null
          brand_id?: string | null
          category?: string
          chunk_count?: number
          content_type?: string | null
          created_at?: string
          current_version?: number | null
          description?: string | null
          embedding_status?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          knowledge_scope?: string
          last_edited_at?: string | null
          last_edited_by?: string | null
          mime_type?: string | null
          organization_id: string
          project_id?: string | null
          public_expires_at?: string | null
          public_password_hash?: string | null
          public_slug?: string | null
          public_view_count?: number | null
          source_type?: string
          source_url?: string | null
          structured_data?: Json | null
          title: string
          updated_at?: string
          uploaded_by: string
          word_count?: number | null
        }
        Update: {
          auto_fill_source?: string | null
          auto_fill_source_url?: string | null
          brand_id?: string | null
          category?: string
          chunk_count?: number
          content_type?: string | null
          created_at?: string
          current_version?: number | null
          description?: string | null
          embedding_status?: string
          error_message?: string | null
          extracted_text?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          knowledge_scope?: string
          last_edited_at?: string | null
          last_edited_by?: string | null
          mime_type?: string | null
          organization_id?: string
          project_id?: string | null
          public_expires_at?: string | null
          public_password_hash?: string | null
          public_slug?: string | null
          public_view_count?: number | null
          source_type?: string
          source_url?: string | null
          structured_data?: Json | null
          title?: string
          updated_at?: string
          uploaded_by?: string
          word_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_base_documents_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_base_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_base_documents_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_document_versions: {
        Row: {
          change_summary: string | null
          changed_by: string | null
          created_at: string | null
          document_id: string | null
          extracted_text: string | null
          id: string
          organization_id: string | null
          structured_data: Json | null
          title: string
          version_number: number
        }
        Insert: {
          change_summary?: string | null
          changed_by?: string | null
          created_at?: string | null
          document_id?: string | null
          extracted_text?: string | null
          id?: string
          organization_id?: string | null
          structured_data?: Json | null
          title: string
          version_number: number
        }
        Update: {
          change_summary?: string | null
          changed_by?: string | null
          created_at?: string | null
          document_id?: string | null
          extracted_text?: string | null
          id?: string
          organization_id?: string | null
          structured_data?: Json | null
          title?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_base_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_document_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_agenda_templates: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          name: string
          organization_id: string
          sections: Json | null
          service_types: string[] | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          organization_id: string
          sections?: Json | null
          service_types?: string[] | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          organization_id?: string
          sections?: Json | null
          service_types?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_agenda_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_participants: {
        Row: {
          id: string
          joined_at: string | null
          left_at: string | null
          meeting_id: string
          role: Database["public"]["Enums"]["meeting_participant_role"]
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string | null
          left_at?: string | null
          meeting_id: string
          role?: Database["public"]["Enums"]["meeting_participant_role"]
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          left_at?: string | null
          meeting_id?: string
          role?: Database["public"]["Enums"]["meeting_participant_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_participants_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_rooms: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          livekit_room_id: string
          name: string
          organization_id: string
          project_id: string
          settings: Json
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          livekit_room_id: string
          name: string
          organization_id: string
          project_id: string
          settings?: Json
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          livekit_room_id?: string
          name?: string
          organization_id?: string
          project_id?: string
          settings?: Json
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_rooms_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_rooms_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_sessions: {
        Row: {
          action_items: Json | null
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          external_meeting_id: string | null
          id: string
          meeting_id: string | null
          notes: string | null
          recording_egress_id: string | null
          speaker_map: Json
          recording_url: string | null
          room_id: string
          source: string
          started_at: string
          summary: string | null
          title: string | null
          transcript_error: string | null
          transcript_segments: Json | null
          transcript_status: string
          transcript_text: string | null
          updated_at: string
        }
        Insert: {
          action_items?: Json | null
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          external_meeting_id?: string | null
          id?: string
          meeting_id?: string | null
          notes?: string | null
          recording_egress_id?: string | null
          speaker_map?: Json
          recording_url?: string | null
          room_id: string
          source?: string
          started_at?: string
          summary?: string | null
          title?: string | null
          transcript_error?: string | null
          transcript_segments?: Json | null
          transcript_status?: string
          transcript_text?: string | null
          updated_at?: string
        }
        Update: {
          action_items?: Json | null
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          external_meeting_id?: string | null
          id?: string
          meeting_id?: string | null
          notes?: string | null
          recording_egress_id?: string | null
          speaker_map?: Json
          recording_url?: string | null
          room_id?: string
          source?: string
          started_at?: string
          summary?: string | null
          title?: string | null
          transcript_error?: string | null
          transcript_segments?: Json | null
          transcript_status?: string
          transcript_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_sessions_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_sessions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "meeting_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      meetings: {
        Row: {
          action_items: Json
          brand_id: string | null
          created_at: string
          created_by: string
          description: string | null
          duration_minutes: number
          id: string
          livekit_room_id: string | null
          meeting_type: Database["public"]["Enums"]["meeting_type"]
          organization_id: string
          project_id: string | null
          recording_url: string | null
          room_id: string | null
          scheduled_at: string
          status: Database["public"]["Enums"]["meeting_status"]
          summary: string | null
          title: string
          transcript: string | null
          updated_at: string
        }
        Insert: {
          action_items?: Json
          brand_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          duration_minutes?: number
          id?: string
          livekit_room_id?: string | null
          meeting_type?: Database["public"]["Enums"]["meeting_type"]
          organization_id: string
          project_id?: string | null
          recording_url?: string | null
          room_id?: string | null
          scheduled_at: string
          status?: Database["public"]["Enums"]["meeting_status"]
          summary?: string | null
          title: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          action_items?: Json
          brand_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          livekit_room_id?: string | null
          meeting_type?: Database["public"]["Enums"]["meeting_type"]
          organization_id?: string
          project_id?: string | null
          recording_url?: string | null
          room_id?: string | null
          scheduled_at?: string
          status?: Database["public"]["Enums"]["meeting_status"]
          summary?: string | null
          title?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meetings_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meetings_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "meeting_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "channel_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_events: {
        Row: {
          channel: string
          created_at: string
          event: string
          id: string
          metadata: Json
          notification_id: string
        }
        Insert: {
          channel: string
          created_at?: string
          event: string
          id?: string
          metadata?: Json
          notification_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          event?: string
          id?: string
          metadata?: Json
          notification_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_events_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string
          digest_frequency: string
          email: boolean
          event_type: string
          id: string
          in_app: boolean
          organization_id: string
          push: boolean
          slack: boolean
          updated_at: string
          user_id: string
          webhook: boolean
        }
        Insert: {
          created_at?: string
          digest_frequency?: string
          email?: boolean
          event_type: string
          id?: string
          in_app?: boolean
          organization_id: string
          push?: boolean
          slack?: boolean
          updated_at?: string
          user_id: string
          webhook?: boolean
        }
        Update: {
          created_at?: string
          digest_frequency?: string
          email?: boolean
          event_type?: string
          id?: string
          in_app?: boolean
          organization_id?: string
          push?: boolean
          slack?: boolean
          updated_at?: string
          user_id?: string
          webhook?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_queue: {
        Row: {
          channels: string[]
          created_at: string
          deliver_after: string
          id: string
          is_processed: boolean
          notification_id: string
          organization_id: string
          processed_at: string | null
          user_id: string
        }
        Insert: {
          channels: string[]
          created_at?: string
          deliver_after: string
          id?: string
          is_processed?: boolean
          notification_id: string
          organization_id: string
          processed_at?: string | null
          user_id: string
        }
        Update: {
          channels?: string[]
          created_at?: string
          deliver_after?: string
          id?: string
          is_processed?: boolean
          notification_id?: string
          organization_id?: string
          processed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_queue_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_queue_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_quiet_hours: {
        Row: {
          active_days: string[] | null
          created_at: string
          end_time: string
          id: string
          is_enabled: boolean
          organization_id: string
          start_time: string
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active_days?: string[] | null
          created_at?: string
          end_time?: string
          id?: string
          is_enabled?: boolean
          organization_id: string
          start_time?: string
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_days?: string[] | null
          created_at?: string
          end_time?: string
          id?: string
          is_enabled?: boolean
          organization_id?: string
          start_time?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_quiet_hours_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_payload: Json | null
          action_taken: boolean
          action_type: string | null
          archived_at: string | null
          body: string | null
          created_at: string
          group_key: string | null
          id: string
          is_archived: boolean
          is_read: boolean
          link: string | null
          metadata: Json
          organization_id: string
          title: string
          type: string
          user_id: string
        }
        Insert: {
          action_payload?: Json | null
          action_taken?: boolean
          action_type?: string | null
          archived_at?: string | null
          body?: string | null
          created_at?: string
          group_key?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          link?: string | null
          metadata?: Json
          organization_id: string
          title: string
          type: string
          user_id: string
        }
        Update: {
          action_payload?: Json | null
          action_taken?: boolean
          action_type?: string | null
          archived_at?: string | null
          body?: string | null
          created_at?: string
          group_key?: string | null
          id?: string
          is_archived?: boolean
          is_read?: boolean
          link?: string | null
          metadata?: Json
          organization_id?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_integrations: {
        Row: {
          config: Json
          created_at: string
          created_by: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          type: string
          updated_at: string
        }
        Insert: {
          config?: Json
          created_at?: string
          created_by: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          type: string
          updated_at?: string
        }
        Update: {
          config?: Json
          created_at?: string
          created_by?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_integrations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          avatar_url: string | null
          created_at: string
          department_id: string | null
          display_name: string | null
          id: string
          is_active: boolean
          job_title: string | null
          organization_id: string
          role: Database["public"]["Enums"]["user_role"]
          skills: string[] | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["user_role"]
          skills?: string[] | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          department_id?: string | null
          display_name?: string | null
          id?: string
          is_active?: boolean
          job_title?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["user_role"]
          skills?: string[] | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_sending_domains: {
        Row: {
          created_at: string
          dns_records: Json
          domain: string
          from_display_name: string | null
          from_local_part: string
          id: string
          last_checked_at: string | null
          organization_id: string
          resend_domain_id: string
          status: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          dns_records?: Json
          domain: string
          from_display_name?: string | null
          from_local_part?: string
          id?: string
          last_checked_at?: string | null
          organization_id: string
          resend_domain_id: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          dns_records?: Json
          domain?: string
          from_display_name?: string | null
          from_local_part?: string
          id?: string
          last_checked_at?: string | null
          organization_id?: string
          resend_domain_id?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_sending_domains_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          default_task_duration_hours: number | null
          disabled_at: string | null
          disabled_reason: string | null
          id: string
          is_disabled: boolean
          logo_url: string | null
          name: string
          settings: Json
          slug: string
          stripe_customer_id: string | null
          timezone: string | null
          updated_at: string
          working_days: string[] | null
        }
        Insert: {
          created_at?: string
          default_task_duration_hours?: number | null
          disabled_at?: string | null
          disabled_reason?: string | null
          id?: string
          is_disabled?: boolean
          logo_url?: string | null
          name: string
          settings?: Json
          slug: string
          stripe_customer_id?: string | null
          timezone?: string | null
          updated_at?: string
          working_days?: string[] | null
        }
        Update: {
          created_at?: string
          default_task_duration_hours?: number | null
          disabled_at?: string | null
          disabled_reason?: string | null
          id?: string
          is_disabled?: boolean
          logo_url?: string | null
          name?: string
          settings?: Json
          slug?: string
          stripe_customer_id?: string | null
          timezone?: string | null
          updated_at?: string
          working_days?: string[] | null
        }
        Relationships: []
      }
      phase_task_templates: {
        Row: {
          description: string | null
          id: string
          is_gate: boolean
          organization_id: string
          phase_name: string
          sort_order: number
          title: string
        }
        Insert: {
          description?: string | null
          id?: string
          is_gate?: boolean
          organization_id: string
          phase_name: string
          sort_order?: number
          title: string
        }
        Update: {
          description?: string | null
          id?: string
          is_gate?: boolean
          organization_id?: string
          phase_name?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "phase_task_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      phases: {
        Row: {
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          milestone_date: string | null
          milestone_name: string | null
          name: string
          project_id: string
          sort_order: number
          start_date: string | null
          status: Database["public"]["Enums"]["phase_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          milestone_date?: string | null
          milestone_name?: string | null
          name: string
          project_id: string
          sort_order?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["phase_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          milestone_date?: string | null
          milestone_name?: string | null
          name?: string
          project_id?: string
          sort_order?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["phase_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "phases_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          notes: string | null
          user_id: string
        }
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      project_decisions: {
        Row: {
          channel_id: string
          content: string
          created_at: string
          id: string
          marked_by: string
          message_id: string
          organization_id: string
          project_id: string
        }
        Insert: {
          channel_id: string
          content: string
          created_at?: string
          id?: string
          marked_by: string
          message_id: string
          organization_id: string
          project_id: string
        }
        Update: {
          channel_id?: string
          content?: string
          created_at?: string
          id?: string
          marked_by?: string
          message_id?: string
          organization_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_decisions_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_decisions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "channel_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_decisions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_intake: {
        Row: {
          budget_range: string | null
          client_name: string | null
          company_name: string | null
          competitors: Json | null
          confidence: string | null
          created_at: string | null
          existing_assets: Json | null
          extracted_by: string | null
          goals: Json | null
          id: string
          industry: string | null
          meeting_id: string | null
          organization_id: string
          pain_points: Json | null
          project_id: string
          raw_extraction: Json | null
          reviewed_by: string | null
          services_requested: string[] | null
          start_date: string | null
          status: string | null
          target_audience: Json | null
          timeline: string | null
          updated_at: string | null
        }
        Insert: {
          budget_range?: string | null
          client_name?: string | null
          company_name?: string | null
          competitors?: Json | null
          confidence?: string | null
          created_at?: string | null
          existing_assets?: Json | null
          extracted_by?: string | null
          goals?: Json | null
          id?: string
          industry?: string | null
          meeting_id?: string | null
          organization_id: string
          pain_points?: Json | null
          project_id: string
          raw_extraction?: Json | null
          reviewed_by?: string | null
          services_requested?: string[] | null
          start_date?: string | null
          status?: string | null
          target_audience?: Json | null
          timeline?: string | null
          updated_at?: string | null
        }
        Update: {
          budget_range?: string | null
          client_name?: string | null
          company_name?: string | null
          competitors?: Json | null
          confidence?: string | null
          created_at?: string | null
          existing_assets?: Json | null
          extracted_by?: string | null
          goals?: Json | null
          id?: string
          industry?: string | null
          meeting_id?: string | null
          organization_id?: string
          pain_points?: Json | null
          project_id?: string
          raw_extraction?: Json | null
          reviewed_by?: string | null
          services_requested?: string[] | null
          start_date?: string | null
          status?: string | null
          target_audience?: Json | null
          timeline?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_intake_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_intake_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_intake_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          project_id: string
          project_role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          project_id: string
          project_role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          project_id?: string
          project_role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          brand_id: string
          created_at: string
          created_by: string
          description: string | null
          end_date: string | null
          id: string
          is_standing: boolean
          name: string
          organization_id: string
          settings: Json
          slug: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          type: Database["public"]["Enums"]["project_type"]
          updated_at: string
          workflow_template_id: string | null
        }
        Insert: {
          brand_id: string
          created_at?: string
          created_by: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_standing?: boolean
          name: string
          organization_id: string
          settings?: Json
          slug: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          type: Database["public"]["Enums"]["project_type"]
          updated_at?: string
          workflow_template_id?: string | null
        }
        Update: {
          brand_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          end_date?: string | null
          id?: string
          is_standing?: boolean
          name?: string
          organization_id?: string
          settings?: Json
          slug?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          type?: Database["public"]["Enums"]["project_type"]
          updated_at?: string
          workflow_template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_workflow_template_id_fkey"
            columns: ["workflow_template_id"]
            isOneToOne: false
            referencedRelation: "workflow_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      publish_log: {
        Row: {
          attempted_at: string | null
          completed_at: string | null
          content_item_id: string
          error_code: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          organization_id: string
          platform: Database["public"]["Enums"]["content_platform"]
          platform_post_id: string | null
          platform_post_url: string | null
          retry_count: number
          social_connection_id: string | null
          status: string
        }
        Insert: {
          attempted_at?: string | null
          completed_at?: string | null
          content_item_id: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          organization_id: string
          platform: Database["public"]["Enums"]["content_platform"]
          platform_post_id?: string | null
          platform_post_url?: string | null
          retry_count?: number
          social_connection_id?: string | null
          status?: string
        }
        Update: {
          attempted_at?: string | null
          completed_at?: string | null
          content_item_id?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json | null
          organization_id?: string
          platform?: Database["public"]["Enums"]["content_platform"]
          platform_post_id?: string | null
          platform_post_url?: string | null
          retry_count?: number
          social_connection_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "publish_log_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "publish_log_social_connection_id_fkey"
            columns: ["social_connection_id"]
            isOneToOne: false
            referencedRelation: "social_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          organization_id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          organization_id: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          organization_id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      schema_versions: {
        Row: {
          applied_at: string
          version: string
        }
        Insert: {
          applied_at?: string
          version: string
        }
        Update: {
          applied_at?: string
          version?: string
        }
        Relationships: []
      }
      service_briefs: {
        Row: {
          approved_by: string | null
          created_at: string | null
          deliverables: Json | null
          generated_by: string | null
          id: string
          intake_id: string | null
          kpis: Json | null
          notes: string | null
          objectives: Json | null
          organization_id: string
          overview: string | null
          project_id: string
          requirements: Json | null
          service_type: string
          status: string | null
          timeline: Json | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          approved_by?: string | null
          created_at?: string | null
          deliverables?: Json | null
          generated_by?: string | null
          id?: string
          intake_id?: string | null
          kpis?: Json | null
          notes?: string | null
          objectives?: Json | null
          organization_id: string
          overview?: string | null
          project_id: string
          requirements?: Json | null
          service_type: string
          status?: string | null
          timeline?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          approved_by?: string | null
          created_at?: string | null
          deliverables?: Json | null
          generated_by?: string | null
          id?: string
          intake_id?: string | null
          kpis?: Json | null
          notes?: string | null
          objectives?: Json | null
          organization_id?: string
          overview?: string | null
          project_id?: string
          requirements?: Json | null
          service_type?: string
          status?: string | null
          timeline?: Json | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_briefs_intake_id_fkey"
            columns: ["intake_id"]
            isOneToOne: false
            referencedRelation: "project_intake"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_briefs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_briefs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      session_participants: {
        Row: {
          created_at: string
          guest_email: string | null
          guest_name: string | null
          id: string
          identity: string
          is_present: boolean
          joined_at: string | null
          left_at: string | null
          role: Database["public"]["Enums"]["meeting_participant_role"]
          session_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          identity: string
          is_present?: boolean
          joined_at?: string | null
          left_at?: string | null
          role?: Database["public"]["Enums"]["meeting_participant_role"]
          session_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          identity?: string
          is_present?: boolean
          joined_at?: string | null
          left_at?: string | null
          role?: Database["public"]["Enums"]["meeting_participant_role"]
          session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "session_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "meeting_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      social_connections: {
        Row: {
          access_token: string
          brand_id: string
          connected_by: string | null
          created_at: string | null
          id: string
          is_active: boolean
          metadata: Json | null
          organization_id: string
          page_access_token: string | null
          platform: Database["public"]["Enums"]["content_platform"]
          platform_page_id: string | null
          platform_page_name: string | null
          platform_page_url: string | null
          platform_user_id: string
          platform_user_name: string | null
          refresh_token: string | null
          scopes: string[] | null
          token_expires_at: string | null
          updated_at: string | null
        }
        Insert: {
          access_token: string
          brand_id: string
          connected_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          organization_id: string
          page_access_token?: string | null
          platform: Database["public"]["Enums"]["content_platform"]
          platform_page_id?: string | null
          platform_page_name?: string | null
          platform_page_url?: string | null
          platform_user_id: string
          platform_user_name?: string | null
          refresh_token?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Update: {
          access_token?: string
          brand_id?: string
          connected_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          organization_id?: string
          page_access_token?: string | null
          platform?: Database["public"]["Enums"]["content_platform"]
          platform_page_id?: string | null
          platform_page_name?: string | null
          platform_page_url?: string | null
          platform_user_id?: string
          platform_user_name?: string | null
          refresh_token?: string | null
          scopes?: string[] | null
          token_expires_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_connections_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          metadata: Json
          organization_id: string
          plan: Database["public"]["Enums"]["subscription_plan"]
          seats: number
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_subscription_id: string
          updated_at: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: Json
          organization_id: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          seats?: number
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_subscription_id: string
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: Json
          organization_id?: string
          plan?: Database["public"]["Enums"]["subscription_plan"]
          seats?: number
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      task_generation_log: {
        Row: {
          brief_id: string | null
          excluded_tasks: Json | null
          full_ai_response: Json | null
          generated_at: string | null
          generated_by: string | null
          id: string
          included_tasks: Json | null
          organization_id: string | null
          project_id: string | null
          service_type: string | null
        }
        Insert: {
          brief_id?: string | null
          excluded_tasks?: Json | null
          full_ai_response?: Json | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          included_tasks?: Json | null
          organization_id?: string | null
          project_id?: string | null
          service_type?: string | null
        }
        Update: {
          brief_id?: string | null
          excluded_tasks?: Json | null
          full_ai_response?: Json | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          included_tasks?: Json | null
          organization_id?: string | null
          project_id?: string | null
          service_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_generation_log_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "service_briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_generation_log_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_generation_log_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_templates: {
        Row: {
          created_at: string | null
          description: string | null
          estimated_hours: number | null
          id: string
          is_default: boolean | null
          organization_id: string | null
          phase_name: string
          service_type: string
          task_name: string
          type: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          estimated_hours?: number | null
          id?: string
          is_default?: boolean | null
          organization_id?: string | null
          phase_name: string
          service_type: string
          task_name: string
          type?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          estimated_hours?: number | null
          id?: string
          is_default?: boolean | null
          organization_id?: string | null
          phase_name?: string
          service_type?: string
          task_name?: string
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          actual_hours: number | null
          assignee_id: string | null
          created_at: string
          created_by: string
          depends_on: string[] | null
          description: string | null
          due_date: string | null
          estimated_hours: number | null
          generation_reason: string | null
          id: string
          notes: string | null
          parent_task_id: string | null
          phase_id: string | null
          priority: number
          project_id: string
          reviewer_id: string | null
          service_type: string | null
          sort_order: number
          source_brief_id: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["task_status"]
          tags: string[] | null
          task_type: string | null
          template_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          actual_hours?: number | null
          assignee_id?: string | null
          created_at?: string
          created_by: string
          depends_on?: string[] | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          generation_reason?: string | null
          id?: string
          notes?: string | null
          parent_task_id?: string | null
          phase_id?: string | null
          priority?: number
          project_id: string
          reviewer_id?: string | null
          service_type?: string | null
          sort_order?: number
          source_brief_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[] | null
          task_type?: string | null
          template_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          actual_hours?: number | null
          assignee_id?: string | null
          created_at?: string
          created_by?: string
          depends_on?: string[] | null
          description?: string | null
          due_date?: string | null
          estimated_hours?: number | null
          generation_reason?: string | null
          id?: string
          notes?: string | null
          parent_task_id?: string | null
          phase_id?: string | null
          priority?: number
          project_id?: string
          reviewer_id?: string | null
          service_type?: string | null
          sort_order?: number
          source_brief_id?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          tags?: string[] | null
          task_type?: string | null
          template_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_phase_id_fkey"
            columns: ["phase_id"]
            isOneToOne: false
            referencedRelation: "phases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_source_brief_id_fkey"
            columns: ["source_brief_id"]
            isOneToOne: false
            referencedRelation: "service_briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "task_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          metadata: Json | null
          organization_id: string
          project_id: string | null
          role: string
          session_id: string | null
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          metadata?: Json | null
          organization_id: string
          project_id?: string | null
          role: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          organization_id?: string
          project_id?: string | null
          role?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcript_chat_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_chat_messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "meeting_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unread_cursors: {
        Row: {
          channel_id: string
          last_read_at: string
          user_id: string
        }
        Insert: {
          channel_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          channel_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "unread_cursors_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_delivery_logs: {
        Row: {
          attempt_number: number
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          integration_id: string
          organization_id: string
          payload: Json
          response_body: string | null
          response_time_ms: number | null
          status_code: number | null
        }
        Insert: {
          attempt_number?: number
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          integration_id: string
          organization_id: string
          payload?: Json
          response_body?: string | null
          response_time_ms?: number | null
          status_code?: number | null
        }
        Update: {
          attempt_number?: number
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          integration_id?: string
          organization_id?: string
          payload?: Json
          response_body?: string | null
          response_time_ms?: number | null
          status_code?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "webhook_delivery_logs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "organization_integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_delivery_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_templates: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          organization_id: string | null
          project_type: Database["public"]["Enums"]["project_type"]
          stages: Json
          transitions: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          organization_id?: string | null
          project_type: Database["public"]["Enums"]["project_type"]
          stages?: Json
          transitions?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          organization_id?: string | null
          project_type?: Database["public"]["Enums"]["project_type"]
          stages?: Json
          transitions?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      client_brand_ids: { Args: never; Returns: string[] }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      get_messages_unread_count: { Args: never; Returns: number }
      get_total_unread_chat_count: { Args: never; Returns: number }
      has_role: {
        Args: { min_role: Database["public"]["Enums"]["user_role"] }
        Returns: boolean
      }
      is_super_admin: { Args: never; Returns: boolean }
      match_embeddings: {
        Args: {
          filter_agency_only?: boolean
          filter_brand_id?: string
          filter_source_type?: Database["public"]["Enums"]["embedding_source_type"]
          match_count?: number
          match_org_id: string
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          chunk_text: string
          id: string
          metadata: Json
          similarity: number
          source_id: string
          source_type: Database["public"]["Enums"]["embedding_source_type"]
        }[]
      }
      next_invoice_number: { Args: { p_org: string }; Returns: number }
      org_brand_ids: { Args: never; Returns: string[] }
      org_id: { Args: never; Returns: string }
      resolve_embedding_brand: {
        Args: {
          p_source_id: string
          p_source_type: Database["public"]["Enums"]["embedding_source_type"]
        }
        Returns: string
      }
      user_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
    }
    Enums: {
      annotation_type: "pin" | "rectangle" | "arrow"
      asset_type:
        | "logo"
        | "image"
        | "video"
        | "document"
        | "font"
        | "icon"
        | "template"
        | "other"
      brief_type: "content_brief" | "project_requirements" | "change_request"
      channel_type: "project" | "direct" | "general" | "announcement"
      content_platform:
        | "instagram"
        | "facebook"
        | "twitter"
        | "linkedin"
        | "tiktok"
        | "youtube"
        | "blog"
        | "newsletter"
        | "other"
      deliverable_status:
        | "draft"
        | "in_review"
        | "approved"
        | "rejected"
        | "final"
      deliverable_type:
        | "wireframe"
        | "mockup"
        | "prototype"
        | "code"
        | "document"
        | "asset"
        | "other"
      embedding_source_type:
        | "brand_guidelines"
        | "meeting_transcript"
        | "content_item"
        | "brief"
        | "comment"
        | "document"
      invite_status: "pending" | "accepted" | "expired" | "revoked"
      invoice_cadence: "monthly" | "quarterly" | "yearly"
      invoice_status: "draft" | "sent" | "paid" | "void"
      meeting_participant_role: "host" | "participant" | "viewer"
      meeting_status: "scheduled" | "in_progress" | "completed" | "cancelled"
      meeting_type: "internal" | "client" | "review"
      phase_status: "not_started" | "in_progress" | "completed" | "skipped"
      project_status: "draft" | "active" | "paused" | "completed" | "archived"
      project_type: "content_ops" | "web_build" | "full_service"
      subscription_plan: "starter" | "pro" | "agency"
      subscription_status:
        | "active"
        | "past_due"
        | "canceled"
        | "incomplete"
        | "incomplete_expired"
        | "trialing"
        | "unpaid"
        | "paused"
      task_status:
        | "backlog"
        | "todo"
        | "in_progress"
        | "in_review"
        | "client_review"
        | "approved"
        | "scheduled"
        | "publishing"
        | "published"
        | "blocked"
        | "done"
      user_role:
        | "admin"
        | "manager"
        | "creator"
        | "developer"
        | "viewer"
        | "client"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      annotation_type: ["pin", "rectangle", "arrow"],
      asset_type: [
        "logo",
        "image",
        "video",
        "document",
        "font",
        "icon",
        "template",
        "other",
      ],
      brief_type: ["content_brief", "project_requirements", "change_request"],
      channel_type: ["project", "direct", "general", "announcement"],
      content_platform: [
        "instagram",
        "facebook",
        "twitter",
        "linkedin",
        "tiktok",
        "youtube",
        "blog",
        "newsletter",
        "other",
      ],
      deliverable_status: [
        "draft",
        "in_review",
        "approved",
        "rejected",
        "final",
      ],
      deliverable_type: [
        "wireframe",
        "mockup",
        "prototype",
        "code",
        "document",
        "asset",
        "other",
      ],
      embedding_source_type: [
        "brand_guidelines",
        "meeting_transcript",
        "content_item",
        "brief",
        "comment",
        "document",
      ],
      invite_status: ["pending", "accepted", "expired", "revoked"],
      invoice_cadence: ["monthly", "quarterly", "yearly"],
      invoice_status: ["draft", "sent", "paid", "void"],
      meeting_participant_role: ["host", "participant", "viewer"],
      meeting_status: ["scheduled", "in_progress", "completed", "cancelled"],
      meeting_type: ["internal", "client", "review"],
      phase_status: ["not_started", "in_progress", "completed", "skipped"],
      project_status: ["draft", "active", "paused", "completed", "archived"],
      project_type: ["content_ops", "web_build", "full_service"],
      subscription_plan: ["starter", "pro", "agency"],
      subscription_status: [
        "active",
        "past_due",
        "canceled",
        "incomplete",
        "incomplete_expired",
        "trialing",
        "unpaid",
        "paused",
      ],
      task_status: [
        "backlog",
        "todo",
        "in_progress",
        "in_review",
        "client_review",
        "approved",
        "scheduled",
        "publishing",
        "published",
        "blocked",
        "done",
      ],
      user_role: [
        "admin",
        "manager",
        "creator",
        "developer",
        "viewer",
        "client",
      ],
    },
  },
} as const
