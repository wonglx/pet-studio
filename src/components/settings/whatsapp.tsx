"use client"

import { useEffect, useState } from "react"

import { SaveBar, SettingsCard, useSave } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { saveSetting } from "@/lib/settings"
import {
  BLANKS,
  DEFAULT_TEMPLATES,
  TEMPLATE_LABEL,
  fillTemplate,
  loadMessageSetup,
  type BlankValues,
  type TemplateKey,
} from "@/lib/whatsapp"

const EXAMPLE: BlankValues = {
  owner: "Ms Tan",
  pet: "Mochi",
  service: "Bath",
  when: "Tue 1 Dec, 10:00",
  date: "Tue 1 Dec",
  time: "10:00",
  total: "RM 50.00",
  number: "INV-000123",
  invoice: "INV-000123",
  method: "Cash",
  items: "1. Bath · Small – RM 40.00\n2. Nail trim – RM 10.00",
}

/** Settings > WhatsApp messages: the saved texts staff send by hand. */
export function WhatsAppSection() {
  const [templates, setTemplates] = useState<Record<TemplateKey, string> | null>(null)
  const [shop, setShop] = useState({ name: "", phone: "" })
  const save = useSave()

  useEffect(() => {
    loadMessageSetup(true).then((s) => {
      setTemplates(s.templates)
      setShop(s.shop)
    })
  }, [])

  if (!templates) return <p className="text-[14px] text-muted-foreground">Loading…</p>

  return (
    <div className="flex flex-col gap-6">
      <p className="rounded-lg bg-accent px-3.5 py-2.5 text-[13px] text-accent-foreground">
        Messages are sent by hand: the app opens WhatsApp with the text ready, and you press Send. Free, using the shop&apos;s own
        WhatsApp. Use the blanks below; the app fills them in.
      </p>

      <SettingsCard title="Blanks you can use">
        <ul className="grid gap-x-4 gap-y-1 p-4 text-[13px] sm:grid-cols-2">
          {(Object.keys(BLANKS) as (keyof typeof BLANKS)[]).map((k) => (
            <li key={k}>
              <span className="font-semibold text-primary">{`{${k}}`}</span> <span className="text-muted-foreground">{BLANKS[k]}</span>
            </li>
          ))}
        </ul>
      </SettingsCard>

      {(Object.keys(TEMPLATE_LABEL) as TemplateKey[]).map((k) => (
        <SettingsCard key={k} title={TEMPLATE_LABEL[k]}>
          <div className="flex flex-col gap-2 p-3">
            <Textarea
              aria-label={`${TEMPLATE_LABEL[k]} message`}
              className="min-h-24 border-0"
              value={templates[k]}
              onChange={(e) => setTemplates({ ...templates, [k]: e.target.value })}
            />
            <div className="rounded-lg bg-muted px-3 py-2">
              <p className="section-label mb-1">Preview</p>
              <p className="text-[13px] whitespace-pre-line">{fillTemplate(templates[k], { ...EXAMPLE, shop: shop.name, shop_phone: shop.phone })}</p>
            </div>
            {templates[k] !== DEFAULT_TEMPLATES[k] ? (
              <Button variant="ghost" className="self-start text-primary" onClick={() => setTemplates({ ...templates, [k]: DEFAULT_TEMPLATES[k] })}>
                Use the original text
              </Button>
            ) : null}
          </div>
        </SettingsCard>
      ))}

      <SaveBar
        {...save}
        onSave={() =>
          save.run(async () => {
            await saveSetting("whatsapp_templates", templates)
            await loadMessageSetup(true)
          })
        }
      />
    </div>
  )
}
