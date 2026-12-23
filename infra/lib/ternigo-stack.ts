import * as path from "path";
import * as cdk from "aws-cdk-lib";
import * as apprunner from "aws-cdk-lib/aws-apprunner";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr_assets from "aws-cdk-lib/aws-ecr-assets";
import * as iam from "aws-cdk-lib/aws-iam";
import * as rds from "aws-cdk-lib/aws-rds";
import { Construct } from "constructs";

export class TernigoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const corsOrigin =
      this.node.tryGetContext("corsOrigin") ||
      "http://localhost:3000,https://main.dummy.amplifyapp.com";

    const vpc = new ec2.Vpc(this, "Vpc", {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        {
          name: "public",
          subnetType: ec2.SubnetType.PUBLIC,
        },
        {
          name: "private",
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
      ],
    });

    const connectorSecurityGroup = new ec2.SecurityGroup(this, "AppRunnerConnectorSg", {
      vpc,
      description: "App Runner VPC connector",
      allowAllOutbound: true,
    });

    const databaseSecurityGroup = new ec2.SecurityGroup(this, "DatabaseSg", {
      vpc,
      description: "RDS PostgreSQL",
      allowAllOutbound: false,
    });

    databaseSecurityGroup.addIngressRule(
      connectorSecurityGroup,
      ec2.Port.tcp(5432),
      "App Runner to PostgreSQL",
    );

    const database = new rds.DatabaseInstance(this, "Database", {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_16_4,
      }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [databaseSecurityGroup],
      credentials: rds.Credentials.fromGeneratedSecret("ternigo_admin"),
      databaseName: "ternigo",
      allocatedStorage: 20,
      maxAllocatedStorage: 50,
      storageEncrypted: true,
      backupRetention: cdk.Duration.days(7),
      deletionProtection: false,
      removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
      publiclyAccessible: false,
    });

    const vpcConnector = new apprunner.CfnVpcConnector(this, "VpcConnector", {
      vpcConnectorName: "ternigo-vpc-connector",
      subnets: vpc.selectSubnets({ subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS }).subnetIds,
      securityGroups: [connectorSecurityGroup.securityGroupId],
    });

    const imageAsset = new ecr_assets.DockerImageAsset(this, "ApiImage", {
      directory: path.join(__dirname, "../../backend"),
      platform: ecr_assets.Platform.LINUX_AMD64,
    });

    const ecrAccessRole = new iam.Role(this, "AppRunnerEcrAccessRole", {
      assumedBy: new iam.ServicePrincipal("tasks.apprunner.amazonaws.com"),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          "service-role/AWSAppRunnerServicePolicyForECRAccess",
        ),
      ],
    });

    const instanceRole = new iam.Role(this, "AppRunnerInstanceRole", {
      assumedBy: new iam.ServicePrincipal("tasks.apprunner.amazonaws.com"),
    });

    database.secret?.grantRead(instanceRole);

    const dbSecret = database.secret!;
    const secretArn = dbSecret.secretArn;

    const apiService = new apprunner.CfnService(this, "ApiService", {
      serviceName: "ternigo-api",
      sourceConfiguration: {
        authenticationConfiguration: {
          accessRoleArn: ecrAccessRole.roleArn,
        },
        autoDeploymentsEnabled: true,
        imageRepository: {
          imageIdentifier: `${imageAsset.imageUri}`,
          imageRepositoryType: "ECR",
          imageConfiguration: {
            port: "4000",
            runtimeEnvironmentVariables: [
              { name: "NODE_ENV", value: "production" },
              { name: "PORT", value: "4000" },
              { name: "DB_SSL", value: "true" },
              { name: "DB_NAME", value: "ternigo" },
              { name: "CORS_ORIGIN", value: corsOrigin },
            ],
            runtimeEnvironmentSecrets: [
              {
                name: "DB_HOST",
                value: `${secretArn}:host::`,
              },
              {
                name: "DB_PORT",
                value: `${secretArn}:port::`,
              },
              {
                name: "DB_USER",
                value: `${secretArn}:username::`,
              },
              {
                name: "DB_PASSWORD",
                value: `${secretArn}:password::`,
              },
            ],
          },
        },
      },
      instanceConfiguration: {
        cpu: "1024",
        memory: "2048",
        instanceRoleArn: instanceRole.roleArn,
      },
      healthCheckConfiguration: {
        protocol: "HTTP",
        path: "/health",
        interval: 10,
        timeout: 5,
        healthyThreshold: 1,
        unhealthyThreshold: 5,
      },
      networkConfiguration: {
        egressConfiguration: {
          egressType: "VPC",
          vpcConnectorArn: vpcConnector.attrVpcConnectorArn,
        },
      },
    });

    apiService.addDependency(vpcConnector);

    new cdk.CfnOutput(this, "ApiServiceUrl", {
      value: `https://${apiService.attrServiceUrl}`,
      description: "Set NEXT_PUBLIC_API_URL in Amplify to this URL",
    });

    new cdk.CfnOutput(this, "DatabaseEndpoint", {
      value: database.dbInstanceEndpointAddress,
    });

    new cdk.CfnOutput(this, "DatabaseSecretArn", {
      value: secretArn,
      description: "RDS credentials in Secrets Manager",
    });

    new cdk.CfnOutput(this, "AmplifyAppRoot", {
      value: "frontend",
      description: "In Amplify Console: monorepo app root = frontend, build spec = amplify.yml",
    });
  }
}
