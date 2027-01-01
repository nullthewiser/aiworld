output "repository" { value = aws_ecr_repository.app.repository_url }
output "address" { value = aws_cloudfront_distribution.app.domain_name }
