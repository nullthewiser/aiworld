{{- define "secretName" -}}{{ .Values.existingSecret | default (printf "%s-secrets" .Release.Name) }}{{- end -}}
{{- define "secretEnv" -}}
- name: {{ .name }}
  valueFrom: { secretKeyRef: { name: {{ include "secretName" .root }}, key: {{ .key }} } }
{{- end -}}
{{- define "hardened" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
runAsNonRoot: true
capabilities: { drop: [ALL] }
seccompProfile: { type: RuntimeDefault }
{{- end -}}
{{- define "certVolume" -}}
- name: {{ .name }}
  secret: { secretName: {{ .release }}-tls-{{ .cert }}, defaultMode: 0440 }
{{- end -}}
{{- /* Kubernetes' recommended labels, which cost and health dashboards group by. Selectors stay on "app". */ -}}
{{- define "labels" -}}
app.kubernetes.io/name: {{ .name }}, app.kubernetes.io/instance: {{ .root.Release.Name | quote }}, app.kubernetes.io/version: {{ .root.Chart.AppVersion | quote }}, app.kubernetes.io/part-of: aiworld, app.kubernetes.io/managed-by: {{ .root.Release.Service }}
{{- end -}}
