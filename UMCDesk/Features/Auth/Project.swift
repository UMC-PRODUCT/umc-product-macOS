//
//  Project.swift
//  Auth
//
//  Created by euijjang97 on 10/6/26.
//

import ProjectDescription
import ProjectDescriptionHelpers

let project = featureProject(
    name: "Auth",
    presentationResources: ["Presentation/Resources/**"],
    includesPresentationTests: true,
    presentationTestDependencies: [
        .target(name: "AuthData"),
        .project(target: "CoreNetwork", path: .relativeToRoot("Core/Network")),
    ]
)
