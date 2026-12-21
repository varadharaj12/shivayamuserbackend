# UserBackend ALB demo

A deliberately small Node.js API to test GitHub OIDC -> ECR -> ECS Fargate -> ALB. It does not use Secrets Manager, S3, a database, or any other external AWS API.

## Application

- Container listens on `0.0.0.0:5000`.
- `GET /health` returns HTTP 200 and is intended for the ALB target-group health check.
- `GET /` returns a simple JSON message.

## Assumptions already configured in AWS

This workflow is prefilled from the AWS setup discussed:

- Region: `us-east-1`
- Account: `974183939611`
- ECR repository: `shivaya/userbackend`
- ECS cluster: `shivayam-userbackend`
- ECS service: `userbackend-service`
- ECS task definition's container name: `Main`
- Task definition image: `974183939611.dkr.ecr.us-east-1.amazonaws.com/shivaya/userbackend:latest`
- GitHub OIDC role: `github-actions-userbackend-role`
- GitHub repository/branch trust subject: `repo:varadharaj12/3-tier-application:ref:refs/heads/main`

**Important:** The ECS service name in the workflow must exactly match the service you create in the cluster. If your service has a different name, change `ECS_SERVICE` in the workflow.

## Add these files to the GitHub repository

Copy `backend/` and `.github/` into the root of `varadharaj12/3-tier-application`, keeping the directory structure. Commit and push to `main`.

## Required ECS task definition settings

Use a Fargate task definition with:

- Container name exactly `Main` (because this matches the existing task definition discussed).
- Image: `974183939611.dkr.ecr.us-east-1.amazonaws.com/shivaya/userbackend:latest`
- Container port: `5000` / TCP
- CloudWatch logging enabled.
- Task execution role attached with `AmazonECSTaskExecutionRolePolicy`.
- No Secrets Manager environment injection is required for this demo.

The task role can be empty for this demo because the app does not call S3 or Secrets Manager.

## Required ECS service / ALB integration

Create or update the ECS service with:

- Cluster: `shivayam-userbackend`
- Launch type / capacity provider: Fargate
- Desired task count: `1`
- VPC: the VPC already created for this demo
- Subnets: private subnets
- Assign public IP: Disabled
- Load balancer: the existing Application Load Balancer `userbackend-alb`
- Listener: HTTP :80
- Target group: `userbackend-tg` (target type must be **IP**)
- Container mapping: `Main:5000`

The ECS service, not a manually attached EC2 instance, registers the Fargate task IP in the target group.

## Security groups and health check

- ALB security group: inbound TCP 80 from the internet. Allow outbound TCP 5000 to the ECS task security group (or allow all outbound).
- ECS task security group: inbound TCP 5000 **from the ALB security group**. Do not open port 5000 to the whole internet.
- Target group protocol/port: HTTP / 5000.
- Target group health-check path: `/health`.
- Success codes: `200` (or `200-399`).

The private subnets need outbound access to ECR and CloudWatch Logs for task startup. The NAT instance/route must be working, or the required VPC endpoints must exist.

## GitHub OIDC role permissions

The GitHub role needs permissions to:

- Authenticate to ECR and push images to `shivaya/userbackend`.
- Call `ecs:UpdateService` and `ecs:DescribeServices` for the ECS service.
- Pass no task roles in this workflow; it only forces a new deployment.

The role trust policy must allow the GitHub OIDC provider with audience `sts.amazonaws.com` and exact subject:

`repo:varadharaj12/3-tier-application:ref:refs/heads/main`

If the actual repository or branch differs, update the trust policy to match exactly.

## Expected result

After the GitHub Actions workflow succeeds:

1. A commit-specific image and `latest` are pushed to ECR.
2. ECS starts a new deployment and replaces the running Fargate task.
3. ECS automatically registers the new task's private IP in the IP-type target group.
4. Target health becomes `Healthy` after `/health` returns HTTP 200.
5. The ALB DNS name should return a JSON response at `/` and a health response at `/health`.

If ALB still returns 503, check ECS service events, running task count, task stopped reason, target-group health reason, and the task security group before changing IAM permissions.
