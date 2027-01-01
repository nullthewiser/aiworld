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
