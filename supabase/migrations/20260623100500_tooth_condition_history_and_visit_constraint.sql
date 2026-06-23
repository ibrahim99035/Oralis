CREATE TABLE public.tooth_condition_history (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    tooth_id uuid NOT NULL REFERENCES public.teeth(id) ON DELETE CASCADE,
    visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
    changed_by uuid NOT NULL REFERENCES public.dentists(id) ON DELETE CASCADE,
    condition text,
    severity integer,
    shade text,
    surfaces_affected text[],
    mobility_grade integer,
    changed_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT tooth_condition_history_pkey PRIMARY KEY (id)
);

ALTER TABLE public.tooth_condition_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON public.tooth_condition_history TO authenticated;
GRANT ALL ON public.tooth_condition_history TO service_role;

CREATE POLICY "Dentists can view history" ON public.tooth_condition_history
    FOR SELECT USING (
        has_role(auth.uid(), 'admin') OR
        has_role(auth.uid(), 'assistant') OR
        (has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.teeth t
            JOIN public.patients p ON t.patient_id = p.id
            WHERE t.id = tooth_condition_history.tooth_id AND p.dentist_id = auth.uid()
        ))
    );

CREATE POLICY "Dentists can insert history" ON public.tooth_condition_history
    FOR INSERT WITH CHECK (
        has_role(auth.uid(), 'admin') OR
        (has_role(auth.uid(), 'dentist') AND EXISTS (
            SELECT 1 FROM public.teeth t
            JOIN public.patients p ON t.patient_id = p.id
            WHERE t.id = tooth_condition_history.tooth_id AND p.dentist_id = auth.uid()
        ))
    );

CREATE UNIQUE INDEX single_open_visit_per_patient 
    ON public.visits (patient_id) 
    WHERE status = 'open';
